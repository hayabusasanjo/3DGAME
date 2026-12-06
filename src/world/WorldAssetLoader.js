// WorldAssetLoader.js - Cached CC0 GLB Asset Pipeline, PBR Texture Synth & InstancedMesh Batcher
// Powers rich 3D visual upgrades while maintaining 60 FPS on Mobile and PC.

class WorldAssetLoader {
  constructor() {
    this.gltfLoader = typeof THREE.GLTFLoader !== 'undefined' ? new THREE.GLTFLoader() : null;
    this.cache = new Map(); // url -> Promise<THREE.Group>
    this.textures = {};
  }

  // Normalize unlit materials (e.g. KHR_materials_unlit in Kenney kits) to lit PBR so Day/Night & Dungeon lights work!
  normalizeMaterials(root) {
    root.traverse((child) => {
      if (!child.isMesh) return;
      child.castShadow = true;
      child.receiveShadow = true;

      const upgradeMat = (mat) => {
        if (!mat) return mat;
        if (mat.isMeshBasicMaterial) {
          return new THREE.MeshStandardMaterial({
            color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
            map: mat.map || null,
            roughness: 0.78,
            metalness: 0.06,
            side: mat.side !== undefined ? mat.side : THREE.FrontSide
          });
        }
        if (mat.isMeshStandardMaterial) {
          if (mat.roughness > 0.9) mat.roughness = 0.85;
          mat.needsUpdate = true;
        }
        return mat;
      };

      if (Array.isArray(child.material)) {
        child.material = child.material.map(upgradeMat);
      } else {
        child.material = upgradeMat(child.material);
      }
    });
  }

  loadTemplate(relPath) {
    if (!this.gltfLoader) return Promise.reject(new Error('GLTFLoader unavailable'));
    const fullUrl = `assets/models/env/${relPath}`;
    if (this.cache.has(fullUrl)) {
      return this.cache.get(fullUrl);
    }

    const promise = new Promise((resolve, reject) => {
      this.gltfLoader.load(
        fullUrl,
        (gltf) => {
          const root = gltf.scene;
          root.position.set(0, 0, 0);
          root.rotation.set(0, 0, 0);
          root.scale.set(1, 1, 1);
          root.updateMatrixWorld(true);
          this.normalizeMaterials(root);
          resolve(root);
        },
        undefined,
        (err) => {
          console.warn(`[WorldAssetLoader] Failed to load ${fullUrl}:`, err);
          reject(err);
        }
      );
    });

    this.cache.set(fullUrl, promise);
    return promise;
  }

  async spawnModel(relPath, parent, options = {}) {
    try {
      const template = await this.loadTemplate(relPath);
      const clone = template.clone();
      if (options.pos) clone.position.copy(options.pos);
      if (options.rotY !== undefined) clone.rotation.y = options.rotY;
      if (options.rotX !== undefined) clone.rotation.x = options.rotX;
      if (options.rotZ !== undefined) clone.rotation.z = options.rotZ;
      if (options.scale !== undefined) {
        if (typeof options.scale === 'number') {
          clone.scale.set(options.scale, options.scale, options.scale);
        } else {
          clone.scale.set(options.scale.x, options.scale.y, options.scale.z);
        }
      }
      if (options.tintHex !== undefined) {
        clone.traverse((c) => {
          if (c.isMesh && c.material && !Array.isArray(c.material)) {
            c.material = c.material.clone();
            c.material.color.lerp(new THREE.Color(options.tintHex), 0.35);
          }
        });
      }
      if (options.hideChildNames && Array.isArray(options.hideChildNames)) {
        clone.traverse((c) => {
          if (options.hideChildNames.includes(c.name)) {
            c.visible = false;
          }
        });
      }
      if (parent) parent.add(clone);
      if (options.onLoad) options.onLoad(clone);
      return clone;
    } catch (e) {
      return null;
    }
  }

  // Batch hundreds of identical 3D GLB props into 1-2 GPU draw calls using InstancedMesh!
  async spawnInstanced(relPath, instances, parent, options = {}) {
    if (!instances || instances.length === 0) return [];
    try {
      const template = await this.loadTemplate(relPath);
      template.updateMatrixWorld(true);

      const parts = [];
      template.traverse((child) => {
        if (child.isMesh && child.geometry) {
          parts.push({
            geometry: child.geometry,
            material: child.material,
            localMatrix: child.matrixWorld.clone()
          });
        }
      });

      const created = [];
      const instMatrix = new THREE.Matrix4();
      const finalMatrix = new THREE.Matrix4();
      const quat = new THREE.Quaternion();
      const euler = new THREE.Euler();
      const scaleVec = new THREE.Vector3();

      parts.forEach((part) => {
        let mat = part.material;
        if (options.tintHex !== undefined && !Array.isArray(mat) && mat && mat.color) {
          mat = mat.clone();
          mat.color.lerp(new THREE.Color(options.tintHex), 0.3);
        }

        const instMesh = new THREE.InstancedMesh(part.geometry, mat, instances.length);
        instMesh.castShadow = options.castShadow !== undefined ? options.castShadow : true;
        instMesh.receiveShadow = options.receiveShadow !== undefined ? options.receiveShadow : true;
        instMesh.frustumCulled = false; // Essential for open-world terrain batches

        for (let i = 0; i < instances.length; i++) {
          const item = instances[i];
          const sx = item.sx !== undefined ? item.sx : (item.scale || 1);
          const sy = item.sy !== undefined ? item.sy : (item.scale || 1);
          const sz = item.sz !== undefined ? item.sz : (item.scale || 1);
          euler.set(item.rotX || 0, item.rotY || 0, item.rotZ || 0);
          quat.setFromEuler(euler);
          scaleVec.set(sx, sy, sz);
          instMatrix.compose(item.pos, quat, scaleVec);
          finalMatrix.multiplyMatrices(instMatrix, part.localMatrix);
          instMesh.setMatrixAt(i, finalMatrix);
        }

        instMesh.instanceMatrix.needsUpdate = true;
        if (parent) parent.add(instMesh);
        created.push(instMesh);
      });

      return created;
    } catch (e) {
      return [];
    }
  }

  // Crisp Seamless Procedural Canvas Textures (Zero extra download bytes, instant load!)
  getTiledTexture(type, repeatX = 16, repeatY = 16) {
    const key = `${type}_${repeatX}_${repeatY}`;
    if (this.textures[key]) return this.textures[key];

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    if (type === 'grass') {
      ctx.fillStyle = '#2fa34f';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 950; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#36b55a' : (i % 3 === 1 ? '#268e43' : '#40c264');
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 8);
      }
    } else if (type === 'dirt') {
      ctx.fillStyle = '#8b6b47';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#795b3a' : '#9d7a54';
        ctx.beginPath();
        ctx.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === 'cobble') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 32) {
        for (let x = 0; x < 256; x += 32) {
          const offset = (y / 32) % 2 === 0 ? 0 : 16;
          ctx.fillStyle = (x + y) % 64 === 0 ? '#64748b' : '#58667a';
          ctx.fillRect((x + offset) % 256 + 2, y + 2, 28, 28);
        }
      }
    } else if (type === 'cavern_floor') {
      ctx.fillStyle = '#182235';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      for (let y = 0; y < 256; y += 64) {
        for (let x = 0; x < 256; x += 64) {
          ctx.fillStyle = ((x + y) / 64) % 2 === 0 ? '#1e293b' : '#1b2638';
          ctx.fillRect(x + 2, y + 2, 60, 60);
          ctx.strokeRect(x, y, 64, 64);
        }
      }
    } else if (type === 'water') {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.lineWidth = 3;
      for (let y = 16; y < 256; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(64, y - 10, 192, y + 10, 256, y);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    this.textures[key] = tex;
    return tex;
  }

  // Reusable Glowing Treasure Chest Builder (KayKit chest_gold / chest GLB + fallback + beacon!)
  createTreasureChestMesh(chestCfg, parent, combatSystem = null) {
    const g = new THREE.Group();
    const y = window.WorldMapConfig ? window.WorldMapConfig.getHeightAt(chestCfg.x, chestCfg.z) : 0.06;
    g.position.set(chestCfg.x, y, chestCfg.z);

    // Subtle upward golden glint ring & beacon
    const beaconMat = new THREE.MeshBasicMaterial({
      color: chestCfg.tier === 'gold' ? 0xfbbf24 : 0x38bdf8,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending
    });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 3.2, 10, 1, true), beaconMat);
    beacon.name = 'chest_beacon';
    beacon.position.y = 1.6;
    g.add(beacon);

    // Instant geometric fallback chest (replaced seamlessly once KayKit chest.glb finishes loading!)
    const fallback = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.55, 0.8),
      new THREE.MeshStandardMaterial({ color: chestCfg.tier === 'gold' ? 0xb45309 : 0x78350f, roughness: 0.6 })
    );
    base.position.y = 0.28;
    fallback.add(base);
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(1.14, 0.24, 0.84),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.3 })
    );
    lid.name = 'chest_lid';
    lid.position.y = 0.65;
    fallback.add(lid);
    g.add(fallback);

    const modelRel = chestCfg.tier === 'gold' ? 'dungeon/chest_gold.glb' : 'dungeon/chest.glb';
    this.spawnModel(modelRel, g, {
      scale: 0.78,
      onLoad: (loaded) => {
        fallback.visible = false;
        loaded.position.y = 0.0;
      }
    });

    if (parent) parent.add(g);
    if (combatSystem && combatSystem.registerChestVisual) {
      combatSystem.registerChestVisual(chestCfg.id, g);
    }
    return g;
  }
}

window.WorldAssetLoader = WorldAssetLoader;
window.worldAssets = new WorldAssetLoader();
