// MultiplayerSystem.js - Real-Time Free Multiplayer Engine & In-Game Chat System
// Powered by WebSockets (Zero Paid Services, Zero Cloud Subscriptions)
// Features: Screen-Space High-DPI Nameplates, True Class 3D Models, Sculpted Wolf Mounts,
// Smooth Movement Interpolation, Instant Tab Focus Sync & Town Chat.

class RemotePlayer {
  constructor(scene, data, camera) {
    this.scene = scene;
    this.camera = camera;
    this.id = data.id;
    this.name = data.name || 'Hero';
    this.classId = data.classId || 'human';
    this.level = data.level || 1;
    this.hp = data.hp || 100;
    this.maxHp = data.maxHp || 100;
    this.weaponTier = data.weaponTier || 1;
    this.equipped = data.equipped || {};
    this.remoteVisualMeshes = {};
    this.weaponAuraLight = null;
    this.dodgeSpinTimer = 0;

    this.container = new THREE.Group();
    this.container.name = `RemotePlayer_${this.id}`;
    this.container.position.set(data.x || 0, data.y || 0.05, data.z || 7.5);
    this.container.rotation.y = data.rotY !== undefined ? data.rotY : Math.PI;

    this.targetPosition = this.container.position.clone();
    this.targetRotationY = this.container.rotation.y;
    this.currentAnim = data.anim || 'idle';
    this.isRiding = !!data.isRiding;

    this.actions = {};
    this.mixer = null;
    this.modelRoot = null;
    this.wolfMesh = null;
    this.wolfLegs = [];
    this.wolfTail = null;
    this.animTime = 0;

    this.baseModelOffsetX = 0;
    this.baseModelOffsetY = 0;
    this.baseModelOffsetZ = 0;

    this.scene.add(this.container);

    this.createHtmlNameplate();
    this.createFallbackMesh();
    this.loadModel();
    this.buildSculptedWolfMount();
  }

  createFallbackMesh() {
    const classColors = { human: 0x38bdf8, elf: 0x34d399, dwarf: 0xfb923c, beastman: 0xf43f5e };
    const color = classColors[this.classId] || 0x38bdf8;
    this.fallbackGroup = new THREE.Group();

    // Body Capsule
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.30, 1.35, 12),
      new THREE.MeshStandardMaterial({ color: color, roughness: 0.5, metalness: 0.1 })
    );
    body.position.y = 0.68;
    body.castShadow = true;
    this.fallbackGroup.add(body);

    // Head Sphere with visor
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
    );
    head.position.y = 1.55;
    head.castShadow = true;
    this.fallbackGroup.add(head);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.1, 0.22),
      new THREE.MeshBasicMaterial({ color: color })
    );
    visor.position.set(0, 1.58, 0.24);
    this.fallbackGroup.add(visor);

    this.container.add(this.fallbackGroup);
  }

  removeFallbackMesh() {
    if (this.fallbackGroup) {
      this.container.remove(this.fallbackGroup);
      this.fallbackGroup = null;
    }
  }

  createHtmlNameplate() {
    let layer = document.getElementById('multiplayer-tags-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'multiplayer-tags-layer';
      layer.style.cssText = `
        position: fixed;
        inset: 0;
        pointer-events: none;
        overflow: hidden;
        z-index: 45;
      `;
      document.body.appendChild(layer);
    }
    this.tagLayer = layer;

    const classIcons = { human: '⚔️', elf: '🌿', dwarf: '🛡️', beastman: '🐺' };
    const icon = classIcons[this.classId] || '⚔️';

    // 1. Sleek, constant-size Screen-Space Nameplate Badge (No blurry giant 3D billboard!)
    const tag = document.createElement('div');
    tag.id = `remote-tag-${this.id}`;
    tag.style.cssText = `
      position: absolute;
      transform: translate(-50%, -100%);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      background: rgba(15, 23, 42, 0.88);
      backdrop-filter: blur(8px);
      border: 1.5px solid #38bdf8;
      border-radius: 10px;
      padding: 4px 9px;
      color: #f8fafc;
      font-family: 'Segoe UI', -apple-system, sans-serif;
      font-size: 11px;
      font-weight: 800;
      white-space: nowrap;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
      transition: opacity 0.15s ease;
      pointer-events: none;
      display: none;
    `;
    const hpPct = Math.max(0, Math.min(100, Math.round((this.hp / Math.max(1, this.maxHp)) * 100)));
    tag.innerHTML = `
      <div style="display:flex;align-items:center;gap:5px;">
        <span>${icon}</span>
        <span style="letter-spacing: 0.4px;">${this.name}</span>
        <span class="rp-lvl" style="background: rgba(56, 189, 248, 0.25); color: #38bdf8; border-radius: 5px; padding: 1px 5px; font-size: 9px;">Lv.${this.level}</span>
      </div>
      <div style="width:100%;height:4px;background:rgba(15,23,42,0.95);border-radius:3px;overflow:hidden;border:1px solid rgba(255,255,255,0.12);">
        <div class="rp-hp-fill" style="width:${hpPct}%;height:100%;background:#10b981;transition:width 0.15s;"></div>
      </div>
    `;
    this.tagLayer.appendChild(tag);
    this.tagElement = tag;

    // 2. Floating Speech Bubble
    const bubble = document.createElement('div');
    bubble.id = `remote-bubble-${this.id}`;
    bubble.style.cssText = `
      position: absolute;
      transform: translate(-50%, -100%);
      background: rgba(255, 255, 255, 0.95);
      color: #0f172a;
      border: 1px solid rgba(0, 0, 0, 0.15);
      border-radius: 12px;
      padding: 6px 12px;
      font-family: 'Segoe UI', -apple-system, sans-serif;
      font-size: 11px;
      font-weight: 700;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
      white-space: nowrap;
      max-width: 220px;
      overflow: hidden;
      text-overflow: ellipsis;
      display: none;
      pointer-events: none;
      transition: opacity 0.2s ease;
    `;
    this.tagLayer.appendChild(bubble);
    this.bubbleElement = bubble;
    this.speechTimer = 0;
  }

  updateNameplate(level, hp = null, maxHp = null) {
    if (level && level !== this.level) {
      this.level = level;
      const lvlEl = this.tagElement ? this.tagElement.querySelector('.rp-lvl') : null;
      if (lvlEl) lvlEl.innerText = `Lv.${this.level}`;
    }
    if (hp !== null && maxHp !== null && this.tagElement) {
      this.hp = hp;
      this.maxHp = Math.max(1, maxHp);
      const fill = this.tagElement.querySelector('.rp-hp-fill');
      if (fill) {
        const pct = Math.max(0, Math.min(100, (this.hp / this.maxHp) * 100));
        fill.style.width = `${pct}%`;
        fill.style.background = pct > 50 ? '#10b981' : (pct > 25 ? '#fbbf24' : '#ef4444');
      }
    }
  }

  syncVisualGear(weaponTier, equipped = {}) {
    if (weaponTier && weaponTier !== this.weaponTier) {
      this.weaponTier = weaponTier;
      if (this.weaponAuraLight) {
        this.container.remove(this.weaponAuraLight);
        this.weaponAuraLight = null;
      }
      if (this.weaponTier >= 2) {
        const col = this.weaponTier >= 3 ? 0xf59e0b : 0x38bdf8;
        const light = new THREE.PointLight(col, 1.5, 5);
        light.position.set(0.4, 1.2, 0.4);
        this.container.add(light);
        this.weaponAuraLight = light;
      }
    }
    const eqKey = JSON.stringify(equipped || {});
    if (eqKey === this._lastEqKey) return;
    this._lastEqKey = eqKey;

    ['head', 'chest', 'cape', 'ring'].forEach(slot => {
      if (this.remoteVisualMeshes[slot]) {
        this.container.remove(this.remoteVisualMeshes[slot]);
        this.remoteVisualMeshes[slot] = null;
      }
      if (!equipped || !equipped[slot]) return;
      const g = new THREE.Group();
      const steel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
      const cloth = new THREE.MeshStandardMaterial({ color: equipped[slot] === 'crimson_cloak' ? 0xdc2626 : 0x0f766e, roughness: 0.85, side: THREE.DoubleSide });
      const crystal = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.4 });
      if (slot === 'chest') {
        for (const px of [-0.34, 0.34]) {
          const p = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), steel);
          p.scale.set(1.0, 0.65, 1.25);
          p.position.set(px, 1.34, 0);
          g.add(p);
        }
      } else if (slot === 'cape') {
        const c = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.15), cloth);
        c.position.set(0, 0.82, -0.22);
        c.rotation.x = 0.16;
        g.add(c);
      } else if (slot === 'head') {
        const tiara = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 16), gold);
        tiara.rotation.x = Math.PI / 2;
        tiara.position.set(0, 1.68, 0.02);
        g.add(tiara);
      } else if (slot === 'ring') {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 10), crystal);
        ring.position.set(0.36, 0.82, 0.1);
        g.add(ring);
      }
      this.container.add(g);
      this.remoteVisualMeshes[slot] = g;
    });
  }

  showSpeech(text) {
    if (!this.bubbleElement) return;
    this.bubbleElement.innerText = text;
    this.bubbleElement.style.display = 'block';
    this.bubbleElement.style.opacity = '1';
    this.speechTimer = 4.5;
  }

  loadModel() {
    if (typeof THREE.GLTFLoader === 'undefined') return;
    const loader = new THREE.GLTFLoader();
    const modelPath = `assets/models/${this.classId}/male.glb`;

    loader.load(modelPath, (gltf) => {
      const model = gltf.scene;

      // Filter exact signature class weapons & armor (identical to CharacterLoader.js)
      const meshFilters = {
        human: ['Knight_Body', 'Knight_Head', 'Knight_ArmLeft', 'Knight_ArmRight', 'Knight_LegLeft', 'Knight_LegRight', 'Knight_Cape', 'Knight_Helmet', '1H_Sword', 'Round_Shield'],
        elf: ['Mage_Body', 'Mage_Head', 'Mage_ArmLeft', 'Mage_ArmRight', 'Mage_LegLeft', 'Mage_LegRight', 'Mage_Cape', 'Mage_Hat', '2H_Staff'],
        dwarf: ['Barbarian_Body', 'Barbarian_Head', 'Barbarian_ArmLeft', 'Barbarian_ArmRight', 'Barbarian_LegLeft', 'Barbarian_LegRight', 'Barbarian_Cape', 'Barbarian_Hat', '2H_Axe'],
        beastman: ['Rogue_Body', 'Rogue_Head', 'Rogue_ArmLeft', 'Rogue_ArmRight', 'Rogue_LegLeft', 'Rogue_LegRight', 'Rogue_Cape', 'Knife', 'Knife_Offhand']
      };

      const keep = meshFilters[this.classId] || meshFilters.human;
      model.traverse((child) => {
        if (child.isMesh || child.isSkinnedMesh) {
          if (keep.includes(child.name)) {
            child.visible = true;
            child.castShadow = true;
            child.receiveShadow = true;
            child.frustumCulled = false; // Prevent camera frustum culled bug!
            if (child.material) {
              child.material.roughness = 0.55;
              child.material.metalness = 0.2;
            }
          } else {
            child.visible = false;
          }
        }
      });

      // Calculate accurate bounding box of visible meshes with bulletproof fallback
      model.updateMatrixWorld(true);
      const box = new THREE.Box3();
      let meshCount = 0;
      model.traverse((child) => {
        if ((child.isMesh || child.isSkinnedMesh) && child.visible) {
          if (child.geometry) {
            if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
            box.expandByObject(child);
            meshCount++;
          }
        }
      });

      if (meshCount === 0 || box.isEmpty() || !isFinite(box.min.y)) {
        box.setFromObject(model);
      }

      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      // Authentic Heroic Proportions & Race Sizing
      let targetHeight = 1.95;
      let widthScale = 1.0;
      let depthScale = 1.0;

      if (this.classId === 'dwarf') {
        targetHeight = 1.45;
        widthScale = 1.35;
        depthScale = 1.25;
      } else if (this.classId === 'elf') {
        targetHeight = 2.05;
        widthScale = 0.95;
        depthScale = 0.95;
      } else if (this.classId === 'beastman') {
        targetHeight = 2.10;
        widthScale = 1.18;
        depthScale = 1.15;
      } else if (this.classId === 'human') {
        targetHeight = 1.95;
        widthScale = 1.0;
        depthScale = 1.0;
      }

      const rawHeight = (size.y && isFinite(size.y) && size.y > 0.05) ? size.y : 1.8;
      const scale = targetHeight / rawHeight;
      model.scale.set(scale * widthScale, scale, scale * depthScale);

      const minY = isFinite(box.min.y) ? box.min.y : 0;
      const cX = isFinite(center.x) ? center.x : 0;
      const cZ = isFinite(center.z) ? center.z : 0;

      // Store base offsets so feet stay exactly on ground plane
      this.baseModelOffsetX = -cX * scale * widthScale;
      this.baseModelOffsetY = -minY * scale;
      this.baseModelOffsetZ = -cZ * scale * depthScale;

      model.position.set(this.baseModelOffsetX, this.baseModelOffsetY, this.baseModelOffsetZ);

      // Skeletal Animation Mixer
      if (gltf.animations && gltf.animations.length > 0) {
        this.mixer = new THREE.AnimationMixer(model);
        gltf.animations.forEach((clip) => {
          this.actions[clip.name] = this.mixer.clipAction(clip);
        });

        const idleClips = {
          human: 'Idle',
          elf: '2H_Melee_Idle',
          dwarf: '2H_Melee_Idle',
          beastman: 'Idle'
        };
        const defaultIdle = this.actions[idleClips[this.classId]] || this.actions['Idle'] || this.actions['Unarmed_Idle'];
        if (defaultIdle) {
          this.currentAction = defaultIdle;
          defaultIdle.play();
        }
      }

      this.removeFallbackMesh();
      this.container.add(model);
      this.modelRoot = model;
    }, undefined, (err) => {
      console.warn('Could not load remote GLB model, fallback silhouette active:', err);
    });
  }

  buildSculptedWolfMount() {
    const wolf = new THREE.Group();
    wolf.name = `WolfMount_${this.id}`;

    const furMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, flatShading: true });
    const underMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, flatShading: true });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.25 });
    const runeGlowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.6, roughness: 0.1 });

    // 1. Torso
    const ribcage = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.40, 1.35, 12), furMat);
    ribcage.rotation.x = Math.PI / 2;
    ribcage.position.set(0, 0.82, 0);
    wolf.add(ribcage);

    const chestRuff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), underMat);
    chestRuff.position.set(0, 0.84, -0.42);
    chestRuff.scale.set(0.9, 0.95, 1.1);
    wolf.add(chestRuff);

    const underbelly = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.9), underMat);
    underbelly.position.set(0, 0.65, 0.05);
    wolf.add(underbelly);

    // 2. Saddle & Stirrups
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.65), saddleMat);
    saddle.position.set(0, 1.05, 0.05);
    wolf.add(saddle);

    for (let side of [-1, 1]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.06), saddleMat);
      strap.position.set(side * 0.4, 0.85, 0.05);
      wolf.add(strap);

      const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 8), goldMat);
      stirrup.position.set(side * 0.4, 0.62, 0.05);
      stirrup.rotation.y = Math.PI / 2;
      wolf.add(stirrup);
    }

    // 3. Neck & Glowing Collar
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.65, 8), furMat);
    neck.position.set(0, 1.12, -0.72);
    neck.rotation.x = -0.55;
    wolf.add(neck);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 16), runeGlowMat);
    collar.position.set(0, 1.06, -0.76);
    collar.rotation.x = Math.PI / 2.8;
    wolf.add(collar);

    // 4. Head, Muzzle & Ears
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.34, -1.02);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), furMat);
    head.scale.set(0.9, 0.95, 1.1);
    headGroup.add(head);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.36), underMat);
    muzzle.position.set(0, -0.06, -0.3);
    headGroup.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), darkMat);
    nose.position.set(0, -0.02, -0.48);
    headGroup.add(nose);

    for (let ex of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), runeGlowMat);
      eye.position.set(ex, 0.08, -0.22);
      headGroup.add(eye);
    }

    for (let side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 4), furMat);
      ear.position.set(side * 0.18, 0.32, 0.05);
      ear.rotation.set(-0.25, 0, -side * 0.15);
      headGroup.add(ear);
    }
    wolf.add(headGroup);

    // 5. Tail
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.95, 0.75);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 0.85, 6), furMat);
    tail.position.set(0, -0.28, 0.28);
    tail.rotation.x = -0.7;
    tailGroup.add(tail);
    this.wolfTail = tailGroup;
    wolf.add(tailGroup);

    // 6. Running Legs
    const legOffsets = [
      { name: 'fl', x: -0.32, z: -0.52, isFront: true },
      { name: 'fr', x: 0.32, z: -0.52, isFront: true },
      { name: 'bl', x: -0.32, z: 0.52, isFront: false },
      { name: 'br', x: 0.32, z: 0.52, isFront: false }
    ];

    this.wolfLegs = legOffsets.map(cfg => {
      const pivot = new THREE.Group();
      pivot.position.set(cfg.x, 0.82, cfg.z);

      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.24), furMat);
      thigh.position.y = -0.18;
      pivot.add(thigh);

      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.16), furMat);
      shin.position.set(0, -0.46, -0.04);
      pivot.add(shin);

      const paw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.22), darkMat);
      paw.position.set(0, -0.66, 0.04);
      pivot.add(paw);

      wolf.add(pivot);
      return { pivot, isFront: cfg.isFront };
    });

    // Face forward along movement direction
    wolf.rotation.y = Math.PI;
    wolf.visible = false;

    this.container.add(wolf);
    this.wolfMesh = wolf;
  }

  setAnim(animName) {
    if (!this.mixer) return;

    const idleClips = {
      human: 'Idle',
      elf: '2H_Melee_Idle',
      dwarf: '2H_Melee_Idle',
      beastman: 'Idle'
    };
    const attackClips = {
      human: '1H_Melee_Attack_Slice_Horizontal',
      elf: 'Spellcast_Shoot',
      dwarf: '2H_Melee_Attack_Spin',
      beastman: 'Dualwield_Melee_Attack_Slice'
    };

    let targetClip = 'Idle';
    if (this.isRiding) {
      targetClip = this.actions['Sit_Chair_Idle'] ? 'Sit_Chair_Idle' : 'Idle';
    } else if (animName === 'run') {
      targetClip = this.actions['Running_A'] ? 'Running_A' : 'Walking_A';
    } else if (animName === 'attack') {
      targetClip = attackClips[this.classId] || '1H_Melee_Attack_Slice_Horizontal';
    } else if (animName === 'sit') {
      targetClip = this.actions['Sit_Chair_Idle'] ? 'Sit_Chair_Idle' : 'Idle';
    } else if (animName === 'jump') {
      targetClip = this.actions['Jump_Full_Short'] ? 'Jump_Full_Short' : 'Jump_Start';
    } else {
      targetClip = idleClips[this.classId] || 'Idle';
    }

    const action = this.actions[targetClip] || this.actions['Idle'];
    if (!action) return;

    if (this.currentAction !== action) {
      if (this.currentAction) this.currentAction.fadeOut(0.15);
      action.reset().fadeIn(0.15).play();
      this.currentAction = action;
    }
  }

  performAttack() {
    this.setAnim('attack');
    if (this.classId === 'elf') {
      this.spawnVisualProjectile();
    } else {
      this.spawnVisualSlash();
    }
    if (window.soundFX) window.soundFX.playAttack(this.classId === 'elf' ? 'spell' : 'slash');
  }

  performDodge() {
    const p = this.container.position;
    if (window.combatSystem && window.combatSystem.damageSystem) {
      window.combatSystem.damageSystem.spawnHitSparks(p, 0xe0f2fe);
    }
  }

  performLevelUp() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 8, 16, 1, true), mat);
    mesh.position.set(this.container.position.x, this.container.position.y + 4, this.container.position.z);
    this.scene.add(mesh);
    const t0 = Date.now();
    const timer = setInterval(() => {
      const e = (Date.now() - t0) / 1000;
      if (e > 1.3) {
        clearInterval(timer);
        if (mesh.parent) mesh.parent.remove(mesh);
      } else {
        mesh.rotation.y += 0.12;
        mat.opacity = 0.85 * (1 - e / 1.3);
      }
    }, 30);
  }

  performSkill(data) {
    this.setAnim('attack');
    this.spawnVisualSkill(data || {});
    if (window.soundFX) window.soundFX.playAttack('spell');
  }

  spawnVisualProjectile() {
    const pPos = this.container.position;
    const rotY = this.container.rotation.y;
    const forward = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY)).normalize();
    const mat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.4, roughness: 0.1 });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mat);
    orb.position.set(pPos.x + forward.x * 0.8, pPos.y + 1.2, pPos.z + forward.z * 0.8);
    this.scene.add(orb);
    let dist = 0;
    const iv = setInterval(() => {
      orb.position.addScaledVector(forward, 0.55);
      dist += 0.55;
      if (dist >= 15) {
        clearInterval(iv);
        if (orb.parent) orb.parent.remove(orb);
      }
    }, 30);
  }

  spawnVisualSlash() {
    const arcGeo = new THREE.RingGeometry(1.2, 2.5, 16, 1, 0, Math.PI * 0.7);
    arcGeo.rotateX(-Math.PI / 2);
    let colorHex = 0x38bdf8;
    if (this.classId === 'dwarf') colorHex = 0xef4444;
    if (this.classId === 'beastman') colorHex = 0xa855f7;
    if (this.classId === 'elf') colorHex = 0x10b981;

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });
    const arcMesh = new THREE.Mesh(arcGeo, mat);
    const pPos = this.container.position;
    const rotY = this.container.rotation.y;
    const forward = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
    arcMesh.position.set(pPos.x + forward.x * 0.9, pPos.y + 0.9, pPos.z + forward.z * 0.9);
    arcMesh.rotation.y = rotY - Math.PI * 0.35;
    this.scene.add(arcMesh);

    setTimeout(() => {
      if (arcMesh.parent) arcMesh.parent.remove(arcMesh);
    }, 220);
  }

  spawnVisualSkill(data) {
    const skillId = data ? data.skillId : null;
    const pPos = this.container.position;
    const rotY = this.container.rotation.y;
    const forward = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY)).normalize();
    const dmgSys = window.combatSystem ? window.combatSystem.damageSystem : null;

    if (skillId === 'frost_nova') {
      const group = new THREE.Group();
      group.position.set(pPos.x, pPos.y + 0.1, pPos.z);
      const iceMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 });
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI * 2) / 8;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.4, 6), iceMat);
        spike.position.set(Math.sin(ang) * 3.2, 0.7, Math.cos(ang) * 3.2);
        group.add(spike);
      }
      this.scene.add(group);
      setTimeout(() => { if (group.parent) group.parent.remove(group); }, 650);
      return;
    }

    if (skillId === 'thunder_strike') {
      const strikePos = pPos.clone().addScaledVector(forward, 6.0);
      const boltMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 24, 8), boltMat);
      bolt.position.set(strikePos.x, strikePos.y + 12, strikePos.z);
      this.scene.add(bolt);
      setTimeout(() => { if (bolt.parent) bolt.parent.remove(bolt); }, 320);
      return;
    }

    if (skillId === 'earth_shatter') {
      const mat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 });
      const fiss = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 3.8), mat);
      const sp = pPos.clone().addScaledVector(forward, 2.5);
      fiss.position.set(sp.x, sp.y + 0.08, sp.z);
      fiss.rotation.y = rotY;
      this.scene.add(fiss);
      setTimeout(() => { if (fiss.parent) fiss.parent.remove(fiss); }, 650);
      return;
    }

    if (skillId === 'shadow_dash' && dmgSys) {
      dmgSys.spawnHitSparks(pPos, 0x9333ea);
      return;
    }

    if (skillId === 'savage_flurry' && dmgSys) {
      for (let i = 0; i < 3; i++) {
        dmgSys.spawnHitSparks(pPos.clone().addScaledVector(forward, 1.4 + i * 0.4), 0xef4444);
      }
      return;
    }

    const colorHex = skillId === 'berserker_warcry' ? 0xef4444 : (skillId === 'holy_cleave' ? 0xfef08a : 0xfbbf24);
    const outerR = skillId === 'holy_cleave' ? 5.0 : 3.2;
    const ringGeo = new THREE.RingGeometry(0.6, outerR, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.set(pPos.x, pPos.y + 0.25, pPos.z);
    this.scene.add(ring);

    let scale = 1.0;
    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = (Date.now() - startTime) / 1000;
      if (elapsed > 0.45) {
        clearInterval(interval);
        if (ring.parent) ring.parent.remove(ring);
      } else {
        scale += 0.14;
        ring.scale.set(scale, 1, scale);
        mat.opacity = (0.45 - elapsed) / 0.45;
      }
    }, 30);
  }

  update(delta, camera) {
    // 1. Smooth position and orientation interpolation
    const prevPos = this.container.position.clone();
    this.container.position.lerp(this.targetPosition, Math.min(1, 16 * delta));

    let diff = (this.targetRotationY - this.container.rotation.y) % (Math.PI * 2);
    if (diff < -Math.PI) diff += Math.PI * 2;
    if (diff > Math.PI) diff -= Math.PI * 2;
    this.container.rotation.y += diff * Math.min(1, 14 * delta);

    const isMoving = this.container.position.distanceTo(prevPos) > 0.005;

    // 2. Synchronize Wolf Mount & Rider Position
    if (this.wolfMesh) {
      this.wolfMesh.visible = this.isRiding;
    }

    if (this.modelRoot) {
      if (this.isRiding) {
        // Elevate hero gracefully onto the saddle with forward displacement
        this.modelRoot.position.set(
          this.baseModelOffsetX,
          this.baseModelOffsetY + 0.58,
          this.baseModelOffsetZ + 0.45
        );
        if (this.currentAction !== this.actions['Sit_Chair_Idle'] && this.actions['Sit_Chair_Idle']) {
          this.setAnim('sit');
        }
      } else {
        this.modelRoot.position.set(
          this.baseModelOffsetX,
          this.baseModelOffsetY,
          this.baseModelOffsetZ
        );
      }
    }

    // 3. Mount Gallop Animation when moving
    if (this.isRiding && this.wolfMesh && this.wolfMesh.visible) {
      if (isMoving) {
        this.animTime += delta * 14;
        const swing = Math.sin(this.animTime) * 0.65;
        this.wolfLegs.forEach((leg, i) => {
          const phase = (i % 2 === 0) ? swing : -swing;
          leg.pivot.rotation.x = phase;
        });
        if (this.wolfTail) {
          this.wolfTail.rotation.z = Math.sin(this.animTime * 0.8) * 0.3;
        }
      } else {
        this.wolfLegs.forEach(leg => {
          leg.pivot.rotation.x *= 0.85;
        });
      }
    }

    // 4. Update Skeletal Animation Mixer
    if (this.mixer) {
      this.mixer.update(delta);
    }

    // 5. Update HTML Screen-Space Nameplate & Speech Bubble (Ultra-Crisp & Proportionate!)
    const activeCamera = camera || this.camera;
    if (activeCamera && this.tagElement) {
      const headHeight = this.isRiding ? 2.5 : 2.05;
      const headWorldPos = new THREE.Vector3(
        this.container.position.x,
        this.container.position.y + headHeight,
        this.container.position.z
      );

      const dist = activeCamera.position.distanceTo(headWorldPos);
      const toHead = headWorldPos.clone().sub(activeCamera.position);
      const camDir = new THREE.Vector3();
      activeCamera.getWorldDirection(camDir);
      const inFront = camDir.dot(toHead) > 0.1;

      headWorldPos.project(activeCamera);

      // In front of camera check and visual range check (< 65m)
      if (inFront && dist < 65) {
        const screenX = (headWorldPos.x * 0.5 + 0.5) * window.innerWidth;
        const screenY = (-headWorldPos.y * 0.5 + 0.5) * window.innerHeight;

        this.tagElement.style.display = 'flex';
        this.tagElement.style.left = `${Math.round(screenX)}px`;
        this.tagElement.style.top = `${Math.round(screenY)}px`;
        this.tagElement.style.opacity = dist > 45 ? `${(65 - dist) / 20}` : '1';

        if (this.bubbleElement && this.speechTimer > 0) {
          this.bubbleElement.style.display = 'block';
          this.bubbleElement.style.left = `${Math.round(screenX)}px`;
          this.bubbleElement.style.top = `${Math.round(screenY - 26)}px`;
        }
      } else {
        this.tagElement.style.display = 'none';
        if (this.bubbleElement) this.bubbleElement.style.display = 'none';
      }
    }

    // 6. Speech Timer Countdown
    if (this.speechTimer > 0) {
      this.speechTimer -= delta;
      if (this.speechTimer <= 0 && this.bubbleElement) {
        this.bubbleElement.style.display = 'none';
      }
    }
  }

  destroy() {
    this.scene.remove(this.container);
    this.removeFallbackMesh();
    if (this.tagElement && this.tagElement.parentNode) {
      this.tagElement.parentNode.removeChild(this.tagElement);
    }
    if (this.bubbleElement && this.bubbleElement.parentNode) {
      this.bubbleElement.parentNode.removeChild(this.bubbleElement);
    }
  }
}

class MultiplayerSystem {
  constructor(scene, playerController, characterLoader, mountSystem, combatSystem) {
    this.scene = scene;
    this.playerController = playerController;
    this.characterLoader = characterLoader;
    this.mountSystem = mountSystem;
    this.combatSystem = combatSystem;
    this.camera = playerController ? playerController.camera : null;

    this.ws = null;
    this.isConnected = false;
    this.serverSimActive = false;
    this.myId = null;
    this.playerName = 'Hero';
    this.classId = 'human';
    this.playersOnline = 1;
    this.reconnectAttempts = 0;
    this.reconnectTimer = null;
    this.syncInterval = null;
    this.keepaliveInterval = null;
    this.hasLoggedDisconnect = false;
    this.nameTakenRejected = false;

    try {
      let tok = sessionStorage.getItem('isekai_ws_session');
      if (!tok) {
        tok = 'sess_' + Math.random().toString(36).slice(2) + '_' + Date.now().toString(36);
        sessionStorage.setItem('isekai_ws_session', tok);
      }
      this.sessionToken = tok;
    } catch (e) {
      this.sessionToken = 'sess_' + Math.random().toString(36).slice(2);
    }

    this.remotePlayers = new Map(); // id -> RemotePlayer

    this.createChatUI();
    this.bindWindowEvents();
    window.multiplayerSystem = this;
  }

  bindWindowEvents() {
    // When switching tabs or focusing window, send instant sync or reconnect if needed
    const sendInstantSync = () => {
      if (this.isConnected && this.ws && this.ws.readyState === WebSocket.OPEN && this.playerController) {
        this.transmitPlayerState();
      } else if (!this.isConnected && !this.nameTakenRejected && (!this.ws || this.ws.readyState === WebSocket.CLOSED)) {
        this.connect(this.playerName, this.classId);
      }
    };

    window.addEventListener('focus', sendInstantSync);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) sendInstantSync();
    });

    // Cleanly close connection on actual window unload
    window.addEventListener('beforeunload', () => {
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.close();
      }
    });
  }

  connect(heroName, classId) {
    this.playerName = heroName || 'Hero';
    this.classId = classId || 'human';

    if (location.protocol === 'file:') {
      this.updateConnectionPill(false, 'Local File Mode');
      this.addChatMessage({
        sender: 'SYSTEM',
        classId: 'system',
        text: 'Open http://localhost:3000 or the live Render URL (not file://) to connect to Multiplayer!'
      });
      return;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    if (this.keepaliveInterval) {
      clearInterval(this.keepaliveInterval);
      this.keepaliveInterval = null;
    }

    // Detach any old WebSocket safely so stale sockets never trigger duplicate reconnect loops
    if (this.ws) {
      const oldWs = this.ws;
      this.ws = null;
      oldWs.onopen = null;
      oldWs.onmessage = null;
      oldWs.onclose = null;
      oldWs.onerror = null;
      try { oldWs.close(); } catch (e) {}
    }

    // Clean up existing remote player avatars before starting new connection
    this.remotePlayers.forEach(r => r.destroy());
    this.remotePlayers.clear();

    this.nameTakenRejected = false;
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${location.host}`;

    try {
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      socket.onopen = () => {
        if (this.ws !== socket) return;
        const wasReconnect = this.hasLoggedDisconnect || this.reconnectAttempts > 0;
        this.reconnectAttempts = 0;
        this.hasLoggedDisconnect = false;
        this.isConnected = true;
        this.updateConnectionPill(true);
        this.addChatMessage({
          sender: 'SYSTEM',
          classId: 'system',
          text: wasReconnect
            ? `🟢 Reconnected to Aetheria Online Realm as [${this.playerName}]!`
            : `Connected to Aetheria Online Realm! Logged in as [${this.playerName}].`
        });

        // Send Join Packet with current state & per-tab sessionToken for seamless reconnects
        const pos = this.playerController ? this.playerController.position : { x: 0, y: 0.05, z: 7.5 };
        const rotY = this.playerController ? this.playerController.rotationY : Math.PI;
        const isRiding = this.playerController ? !!this.playerController.isRidingMount : false;

        const inv = window.gameHUD ? window.gameHUD.inventorySystem : null;
        const equipped = inv && inv.equipped ? {
          head: inv.equipped.head ? inv.equipped.head.id : null,
          chest: inv.equipped.chest ? inv.equipped.chest.id : null,
          cape: inv.equipped.cape ? inv.equipped.cape.id : null,
          ring: inv.equipped.ring ? inv.equipped.ring.id : null
        } : {};
        socket.send(JSON.stringify({
          type: 'join',
          sessionToken: this.sessionToken,
          name: this.playerName,
          classId: this.classId,
          x: Number(pos.x.toFixed(2)),
          y: Number(pos.y.toFixed(2)),
          z: Number(pos.z.toFixed(2)),
          rotY: Number(rotY.toFixed(3)),
          isRiding: isRiding,
          level: this.combatSystem ? this.combatSystem.level : 1,
          hp: this.combatSystem ? Math.round(this.combatSystem.hp) : 100,
          maxHp: this.combatSystem ? Math.round(this.combatSystem.maxHp) : 100,
          weaponTier: this.combatSystem ? (this.combatSystem.weaponTier || 1) : 1,
          equipped
        }));

        this.startSyncLoop();
        this.startKeepalive();
      };

      socket.onmessage = (event) => {
        if (this.ws !== socket) return;
        try {
          const msg = JSON.parse(event.data);
          this.handlePacket(msg);
        } catch (e) {
          console.warn('Packet parse error:', e);
        }
      };

      socket.onclose = () => {
        if (this.ws !== socket) return;
        this.isConnected = false;
        this.serverSimActive = false;
        if (this.syncInterval) {
          clearInterval(this.syncInterval);
          this.syncInterval = null;
        }
        if (this.keepaliveInterval) {
          clearInterval(this.keepaliveInterval);
          this.keepaliveInterval = null;
        }

        if (this.nameTakenRejected) {
          this.updateConnectionPill(false, 'Name In Use');
          return;
        }

        this.reconnectAttempts++;
        const delayMs = Math.min(6000, 2500 + (this.reconnectAttempts - 1) * 1000);
        this.updateConnectionPill(false, `Reconnecting (${this.reconnectAttempts})`);

        if (!this.hasLoggedDisconnect) {
          this.hasLoggedDisconnect = true;
          this.addChatMessage({
            sender: 'SYSTEM',
            classId: 'system',
            text: `Disconnected from multiplayer server. Auto-reconnecting (waking server if asleep)...`
          });
        }

        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          this.connect(this.playerName, this.classId);
        }, delayMs);
      };

      socket.onerror = (err) => {
        if (this.ws !== socket) return;
        console.warn('WebSocket status:', err);
      };
    } catch (e) {
      console.warn('Could not connect to WebSocket:', e);
    }
  }

  startKeepalive() {
    if (this.keepaliveInterval) clearInterval(this.keepaliveInterval);
    this.keepaliveInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({ type: 'ping' }));
        } catch (e) {}
      }
    }, 15000);
  }

  sendPlayerAction(action, data = {}) {
    if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      type: 'action',
      action: action,
      data: data
    }));
  }

  sendSiegeStart() {
    if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'start_siege' }));
  }

  sendSiegeDamage(raiderId, amount, isCrit) {
    if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      type: 'siege_damage',
      raiderId,
      amount: Math.round(amount),
      isCrit: !!isCrit
    }));
  }

  sendMonsterDamage(monsterId, amount, isCrit, attackerPos) {
    if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      type: 'monster_damage',
      monsterId: monsterId,
      amount: Math.round(amount),
      isCrit: !!isCrit,
      attackerName: this.playerName,
      attackerPos: attackerPos ? { x: Number(attackerPos.x.toFixed(2)), y: Number(attackerPos.y.toFixed(2)), z: Number(attackerPos.z.toFixed(2)) } : null
    }));
  }

  transmitPlayerState() {
    if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (!this.playerController) return;

    const pos = this.playerController.position;
    const rotY = this.playerController.rotationY;
    const anim = this.characterLoader ? this.characterLoader.currentActionName : 'idle';
    const isRiding = this.playerController.isRidingMount || (this.mountSystem && this.mountSystem.isMounted);
    const lvl = this.combatSystem ? this.combatSystem.level : 1;
    const hp = this.combatSystem ? Math.round(this.combatSystem.hp) : 100;
    const maxHp = this.combatSystem ? Math.round(this.combatSystem.maxHp) : 100;
    const weaponTier = this.combatSystem ? (this.combatSystem.weaponTier || 1) : 1;
    const inv = window.gameHUD ? window.gameHUD.inventorySystem : null;
    const equipped = inv && inv.equipped ? {
      head: inv.equipped.head ? inv.equipped.head.id : null,
      chest: inv.equipped.chest ? inv.equipped.chest.id : null,
      cape: inv.equipped.cape ? inv.equipped.cape.id : null,
      ring: inv.equipped.ring ? inv.equipped.ring.id : null
    } : {};

    this.ws.send(JSON.stringify({
      type: 'update',
      x: Number(pos.x.toFixed(2)),
      y: Number(pos.y.toFixed(2)),
      z: Number(pos.z.toFixed(2)),
      rotY: Number(rotY.toFixed(3)),
      anim: anim,
      isRiding: !!isRiding,
      level: lvl,
      hp,
      maxHp,
      weaponTier,
      equipped
    }));
  }

  sendMonsterSync(monsters) {
    if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({
      type: 'monster_sync',
      monsters: monsters
    }));
  }

  startSyncLoop() {
    if (this.syncInterval) clearInterval(this.syncInterval);
    // Transmit position update every 45ms (~22 packets per sec, highly responsive & bandwidth-light)
    this.syncInterval = setInterval(() => {
      this.transmitPlayerState();
    }, 45);
  }

  handlePacket(msg) {
    if (msg.type === 'pong') {
      if (typeof msg.playersOnline === 'number') {
        this.playersOnline = msg.playersOnline;
        this.updateConnectionPill(true);
      }
      return;
    }

    if (msg.type === 'init') {
      this.myId = msg.id;
      this.serverSimActive = true;
      if (typeof msg.playersOnline === 'number') {
        this.playersOnline = msg.playersOnline;
        this.updateConnectionPill(true);
      }

      // Sync World Clock & Weather immediately
      if (msg.worldTime && window.gameEnvironment && window.gameEnvironment.syncFromServer) {
        window.gameEnvironment.syncFromServer(msg.worldTime.timeOfDay, msg.worldTime.weather);
      }

      // Synchronize world monster states & positions from authoritative server
      if (msg.monsters && window.combatSystem) {
        for (const [mId, mData] of Object.entries(msg.monsters)) {
          const m = window.combatSystem.getMonsterById(mId);
          if (m) {
            m.hp = mData.hp;
            m.updateHealthBar();
            if (mData.isDead) {
              m.isDead = true;
              m.state = 'DEAD';
              m.group.visible = false;
            }
          }
        }
      }
      if (Array.isArray(msg.monsterPositions) && window.combatSystem) {
        msg.monsterPositions.forEach(mNet => {
          const m = window.combatSystem.getMonsterById(mNet.id);
          if (m && !m.isDead) {
            m.applyServerState(mNet.x, mNet.y, mNet.z, mNet.rotY, mNet.state);
          }
        });
      }
      if (Array.isArray(msg.siegeRaiders) && msg.siegeRaiders.length > 0 && window.combatSystem && window.combatSystem.handleSiegeEvent) {
        window.combatSystem.handleSiegeEvent({ type: 'siege_started', raiders: msg.siegeRaiders });
      }

      // Spawn all existing players already in the world (Skip self)
      if (msg.existingPlayers && Array.isArray(msg.existingPlayers)) {
        msg.existingPlayers.forEach(pData => {
          const isMe = (pData.id === this.myId);
          if (!isMe && !this.remotePlayers.has(pData.id)) {
            const remote = new RemotePlayer(this.scene, pData, this.camera);
            if (pData.weaponTier || pData.equipped) remote.syncVisualGear(pData.weaponTier, pData.equipped);
            this.remotePlayers.set(pData.id, remote);
          }
        });
      }
    }

    else if (msg.type === 'player_joined') {
      if (typeof msg.playersOnline === 'number') {
        this.playersOnline = msg.playersOnline;
        this.updateConnectionPill(true);
      }
      const pData = msg.player;
      const isMe = pData && (pData.id === this.myId);
      if (pData && !isMe && !this.remotePlayers.has(pData.id)) {
        const remote = new RemotePlayer(this.scene, pData, this.camera);
        if (pData.weaponTier || pData.equipped) remote.syncVisualGear(pData.weaponTier, pData.equipped);
        this.remotePlayers.set(pData.id, remote);
      }
    }

    else if (msg.type === 'world_time') {
      if (window.gameEnvironment && window.gameEnvironment.syncFromServer) {
        window.gameEnvironment.syncFromServer(msg.timeOfDay, msg.weather);
      }
    }

    else if (msg.type === 'monster_world_state') {
      this.serverSimActive = true;
      if (window.combatSystem && Array.isArray(msg.monsters)) {
        msg.monsters.forEach(mNet => {
          const m = window.combatSystem.getMonsterById(mNet.id);
          if (m && !m.isDead && m.applyServerState) {
            m.applyServerState(mNet.x, mNet.y, mNet.z, mNet.rotY, mNet.state, mNet.hp);
          }
        });
      }
    }

    else if (msg.type === 'boss_telegraph') {
      if (window.combatSystem && window.combatSystem.spawnBossTelegraph) {
        window.combatSystem.spawnBossTelegraph(msg);
      }
    }

    else if (msg.type === 'siege_started' || msg.type === 'siege_state' || msg.type === 'siege_damaged' || msg.type === 'siege_complete') {
      if (window.combatSystem && window.combatSystem.handleSiegeEvent) {
        window.combatSystem.handleSiegeEvent(msg);
      }
    }

    else if (msg.type === 'name_taken') {
      this.nameTakenRejected = true;
      if (window.gameHUD) {
        window.gameHUD.showSimpleToast(`⚠️ "${msg.name}" is already online!`);
      }
      alert(`⚠️ PANGALAN TAKEN: Ang Hero Name "${msg.name}" ay kasalukuyang online na sa server!\nPumili ng ibang natatanging pangalan.`);
      if (this.ws) {
        try { this.ws.close(); } catch (e) {}
      }
    }

    else if (msg.type === 'monster_damaged') {
      if (window.combatSystem) {
        const monster = window.combatSystem.getMonsterById(msg.monsterId);
        if (monster) {
          // Visual hit & HP update without triggering double-damage or local phantom kill
          if (monster.receiveNetworkHit) {
            monster.receiveNetworkHit(msg.damage, msg.hp, msg.isCrit, msg.attackerPos);
          } else {
            monster.hp = msg.hp;
            monster.updateHealthBar();
          }

          if (msg.isKilled && !monster.isDead) {
            const myPos = this.playerController ? this.playerController.position : null;
            const dPos = msg.deathPos || monster.position;
            const nearKill = myPos && dPos ? Math.hypot(myPos.x - dPos.x, myPos.z - dPos.z) <= 30.0 : false;
            const contributed = Array.isArray(msg.contributors) && this.myId && msg.contributors.includes(this.myId);
            const rewardEligible = (msg.killerId === this.myId) || contributed || nearKill;

            monster.die(false, rewardEligible);
            if (monster.isBoss && rewardEligible && window.gameHUD) {
              window.gameHUD.triggerZoneBanner('👑 BOSS SLAIN IN CO-OP!', `${monster.name} slain by party cooperation!`);
            }
          }
        }
      }
    }

    else if (msg.type === 'monster_respawn') {
      if (window.combatSystem) {
        const monster = window.combatSystem.getMonsterById(msg.monsterId);
        if (monster) {
          monster.respawn();
          if (monster.isBoss && window.gameHUD) {
            window.gameHUD.showSimpleToast(`⚠️ ${monster.name} has respawned!`);
          }
        }
      }
    }

    else if (msg.type === 'monster_sync') {
      if (window.combatSystem && Array.isArray(msg.monsters)) {
        msg.monsters.forEach(mNet => {
          const m = window.combatSystem.getMonsterById(mNet.id);
          if (m && !m.isDead) {
            m.syncRemoteState(mNet.x, mNet.y, mNet.z, mNet.rotY, mNet.state);
          }
        });
      }
    }

    else if (msg.type === 'player_moved') {
      const remote = this.remotePlayers.get(msg.id);
      if (remote) {
        remote.targetPosition.set(msg.x, msg.y, msg.z);
        remote.targetRotationY = msg.rotY;
        remote.isRiding = !!msg.isRiding;
        remote.setAnim(msg.anim);
        remote.updateNameplate(msg.level, msg.hp, msg.maxHp);
        if (msg.weaponTier || msg.equipped) {
          remote.syncVisualGear(msg.weaponTier, msg.equipped);
        }
      }
    }

    else if (msg.type === 'player_action') {
      const remote = this.remotePlayers.get(msg.id);
      if (remote) {
        if (msg.action === 'attack') {
          remote.performAttack();
        } else if (msg.action === 'skill') {
          remote.performSkill(msg.data);
        } else if (msg.action === 'dodge') {
          remote.performDodge();
        } else if (msg.action === 'level_up') {
          remote.performLevelUp();
        } else {
          remote.setAnim(msg.action);
        }
      }
    }

    else if (msg.type === 'player_left') {
      if (typeof msg.playersOnline === 'number') {
        this.playersOnline = msg.playersOnline;
        this.updateConnectionPill(this.isConnected);
      }
      const remote = this.remotePlayers.get(msg.id);
      if (remote) {
        remote.destroy();
        this.remotePlayers.delete(msg.id);
      }
    }

    else if (msg.type === 'chat') {
      this.addChatMessage(msg);
      if (msg.id && this.remotePlayers.has(msg.id)) {
        this.remotePlayers.get(msg.id).showSpeech(msg.text);
      }
    }
  }

  createChatUI() {
    const chatContainer = document.createElement('div');
    chatContainer.id = 'game-chat-panel';
    chatContainer.innerHTML = `
      <style>
        #game-chat-panel {
          position: absolute;
          left: 12px;
          bottom: 132px;
          width: 292px;
          max-height: 205px;
          background: rgba(15, 23, 42, 0.78);
          backdrop-filter: blur(14px);
          border: 1px solid rgba(255, 255, 255, 0.15);
          border-radius: 16px;
          display: flex;
          flex-direction: column;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
          z-index: 50;
          overflow: hidden;
          transition: all 0.25s ease;
        }
        #chat-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 14px;
          background: rgba(2, 132, 199, 0.2);
          border-bottom: 1px solid rgba(255, 255, 255, 0.1);
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1px;
          color: #38bdf8;
        }
        #chat-status-dot {
          display: inline-block;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #ef4444;
          margin-right: 6px;
        }
        #chat-status-dot.online {
          background: #10b981;
          box-shadow: 0 0 8px #10b981;
        }
        #chat-messages {
          flex: 1;
          overflow-y: auto;
          padding: 10px 14px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          font-family: 'Segoe UI', sans-serif;
          font-size: 12px;
          line-height: 1.4;
          max-height: 140px;
        }
        .chat-msg {
          word-break: break-word;
          color: #f1f5f9;
        }
        .chat-sender {
          font-weight: 800;
          color: #38bdf8;
        }
        .chat-sender.system {
          color: #fbbf24;
          font-style: italic;
        }
        .chat-time {
          font-size: 10px;
          color: #64748b;
          margin-right: 6px;
        }
        #chat-input-row {
          display: flex;
          padding: 6px 10px;
          background: rgba(0, 0, 0, 0.35);
          border-top: 1px solid rgba(255, 255, 255, 0.1);
        }
        #chat-input {
          flex: 1;
          background: transparent;
          border: none;
          color: #f8fafc;
          font-size: 12px;
          font-family: inherit;
          outline: none;
        }
        #chat-input::placeholder {
          color: #94a3b8;
        }
        #chat-send-btn {
          background: #0284c7;
          border: none;
          color: white;
          padding: 4px 10px;
          border-radius: 8px;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }

        /* Mobile Responsive Chat: Collapsed by default on mobile, opens cleanly as modal */
        @media (max-width: 1024px), (pointer: coarse) {
          #game-chat-panel {
            left: 12px !important;
            top: 56px !important;
            bottom: auto !important;
            width: min(320px, 85vw) !important;
            max-height: 180px !important;
            z-index: 100 !important;
            background: rgba(15, 23, 42, 0.96) !important;
            border: 1.5px solid #38bdf8 !important;
            box-shadow: 0 10px 30px rgba(0,0,0,0.8) !important;
            display: none;
          }
          #game-chat-panel.mobile-open {
            display: flex !important;
          }
        }
      </style>
      <div id="chat-header">
        <span><span id="chat-status-dot"></span>AETHERIA WORLD CHAT <span id="chat-online-count" style="font-size:10px;color:#94a3b8;font-weight:700;"></span></span>
        <button id="chat-close-btn" style="background: none; border: none; color: #94a3b8; font-size: 14px; font-weight: bold; cursor: pointer; padding: 0 6px;">✕</button>
      </div>
      <div id="chat-messages"></div>
      <div id="chat-input-row">
        <input type="text" id="chat-input" placeholder="Type message... (Press Enter)" maxlength="100" autocomplete="off" />
        <button id="chat-send-btn">Send</button>
      </div>
    `;

    document.body.appendChild(chatContainer);

    const input = document.getElementById('chat-input');
    const sendBtn = document.getElementById('chat-send-btn');
    const closeBtn = document.getElementById('chat-close-btn');

    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        chatContainer.classList.remove('mobile-open');
      });
    }

    const sendCurrentMsg = () => {
      const val = input.value.trim();
      if (val && this.isConnected && this.ws) {
        this.ws.send(JSON.stringify({
          type: 'chat',
          text: val
        }));
        input.value = '';
      }
      input.blur();
    };

    sendBtn.addEventListener('click', sendCurrentMsg);

    input.addEventListener('focus', () => {
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    });

    input.addEventListener('keydown', (e) => {
      e.stopPropagation(); // Prevent WASD player movement while typing!
      if (e.key === 'Enter') {
        sendCurrentMsg();
      } else if (e.key === 'Escape') {
        input.blur();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && document.activeElement !== input) {
        e.preventDefault();
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        input.focus();
      }
    });
  }

  updateConnectionPill(online, statusLabel = '') {
    const dot = document.getElementById('chat-status-dot');
    if (dot) {
      if (online) dot.classList.add('online');
      else dot.classList.remove('online');
    }
    const countEl = document.getElementById('chat-online-count');
    if (countEl) {
      if (online) {
        countEl.textContent = `(${Math.max(1, this.playersOnline || 1)} Online)`;
        countEl.style.color = '#34d399';
      } else {
        countEl.textContent = statusLabel ? `(${statusLabel})` : '(Offline)';
        countEl.style.color = '#fbbf24';
      }
    }
  }

  addChatMessage(msg) {
    const list = document.getElementById('chat-messages');
    if (!list) return;

    const row = document.createElement('div');
    row.className = 'chat-msg';

    const timeSpan = `<span class="chat-time">${msg.time || ''}</span>`;
    const isSystem = msg.sender === 'SYSTEM' || msg.classId === 'system';
    const senderSpan = `<span class="chat-sender ${isSystem ? 'system' : ''}">[${msg.sender}]:</span>`;
    const textSpan = ` <span>${msg.text}</span>`;

    row.innerHTML = timeSpan + senderSpan + textSpan;
    list.appendChild(row);

    while (list.children.length > 40) {
      list.removeChild(list.firstChild);
    }
    list.scrollTop = list.scrollHeight;
  }

  update(delta) {
    const cam = this.camera || (this.playerController ? this.playerController.camera : null);
    this.remotePlayers.forEach(remote => {
      remote.update(delta, cam);
    });
  }
}

window.MultiplayerSystem = MultiplayerSystem;
window.RemotePlayer = RemotePlayer;
