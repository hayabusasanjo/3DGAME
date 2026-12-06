// Plains.js - Expanded 330m x 155m Organized Open Kingdom: Whispering Realm
// Connects Capital Aetheria South Gate to 4 Organized Regions:
// 1. South Whispering Meadows (Starter Lv. 1-4) + Spinning Windmill Farm & Crossroads Ruins
// 2. West Emerald Mistwood & Slime Mire Hollow (Lv. 3-5) + Boardwalks & Giant Toadstools
// 3. East Crimson Canyon & Goblin Warband Fortress (Lv. 5-7) + Castle Towers, Tents & Palisades
// 4. Crystal River with 3 Traversable Bridges + Watermill + Citadel Mountain Gatehouse (z = 168)
// Features InstancedMesh CC0 Kenney Nature Forests, Procedural PBR Textures & Treasure Chests!

class WhisperingPlains {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'WhisperingPlains';
    this.chestEntries = [];
    this.animatedProps = [];
    this.obstacles = [];
    this.outpostNPCs = {};
    this.outpostMixers = [];
    this.riverOffset = 0;

    this.initMaterials();
    this.buildTerrain();
    this.buildRoadNetworkAndFences();
    this.buildCrystalRiverAndBridges();
    this.buildWindmillFarm();
    this.buildRuinsCrossroads();
    this.buildSlimeMire();
    this.buildGoblinFortress();
    this.buildCitadelGatehouse();
    this.buildInstancedForestAndRocks();
    this.buildTreasureChests();
    this.buildWindParticles();
    this.loadOutpostNPCs();

    this.scene.add(this.group);
  }

  initMaterials() {
    const grassTex = window.worldAssets ? window.worldAssets.getTiledTexture('grass', 42, 24) : null;
    const dirtTex = window.worldAssets ? window.worldAssets.getTiledTexture('dirt', 2, 24) : null;
    const waterTex = window.worldAssets ? window.worldAssets.getTiledTexture('water', 28, 2) : null;

    this.grassMat = new THREE.MeshStandardMaterial({
      color: 0x38b259,
      map: grassTex,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true
    });

    this.hillGrassMat = new THREE.MeshStandardMaterial({
      color: 0x2e9b4c,
      roughness: 0.9,
      flatShading: true
    });

    this.dirtPathMat = new THREE.MeshStandardMaterial({
      color: 0x9c7b56,
      map: dirtTex,
      roughness: 0.95
    });

    this.riverWaterTex = waterTex;
    this.riverMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      map: waterTex,
      emissive: 0x0369a1,
      emissiveIntensity: 0.15,
      roughness: 0.15,
      metalness: 0.45,
      transparent: true,
      opacity: 0.82
    });

    this.fenceMat = new THREE.MeshStandardMaterial({ color: 0x543828, roughness: 0.8 });
    this.ancientStoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72, metalness: 0.12 });
    this.canyonRockMat = new THREE.MeshStandardMaterial({ color: 0x785946, roughness: 0.9, flatShading: true });
    this.darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, flatShading: true });

    this.runeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.8,
      roughness: 0.2
    });

    this.marshGrassMat = new THREE.MeshStandardMaterial({ color: 0x1e3a1e, roughness: 0.95, flatShading: true });
    this.marshWaterMat = new THREE.MeshStandardMaterial({
      color: 0x0f766e,
      emissive: 0x042f2e,
      emissiveIntensity: 0.25,
      roughness: 0.12,
      metalness: 0.4,
      transparent: true,
      opacity: 0.86
    });

    this.shroomStemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 });
    this.shroomCapCyan = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.25, roughness: 0.2 });
    this.shroomCapEmerald = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 1.25, roughness: 0.2 });
    this.spikesMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    this.campfireFireMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 2.8 });
  }

  buildTerrain() {
    // Expanded 340m x 162m Continuous Terrain (x: -170..170, z: 14..176, center z = 95)
    const plainsGeo = new THREE.PlaneGeometry(340, 162, 68, 40);
    plainsGeo.rotateX(-Math.PI / 2);

    const pos = plainsGeo.attributes.position;
    const centerZ = 95.0;
    const getH = window.WorldMapConfig ? window.WorldMapConfig.getHeightAt : () => 0.05;

    for (let i = 0; i < pos.count; i++) {
      const worldX = pos.getX(i);
      const worldZ = pos.getZ(i) + centerZ;
      pos.setY(i, getH(worldX, worldZ));
    }
    plainsGeo.computeVertexNormals();

    const plainsMesh = new THREE.Mesh(plainsGeo, this.grassMat);
    plainsMesh.position.set(0, 0, centerZ);
    plainsMesh.receiveShadow = true;
    plainsMesh.updateMatrixWorld(true);
    this.group.add(plainsMesh);
    this.plainsMesh = plainsMesh;

    // Scenic Outer Perimeter Mountains framing the entire Kingdom (Visual horizon bounds)
    this.hills = [];
    const perimeterHills = [
      { x: -172, z: 32, sx: 22, sy: 14, sz: 22 },
      { x: -175, z: 88, sx: 24, sy: 16, sz: 24 },
      { x: -172, z: 148, sx: 24, sy: 18, sz: 24 },
      { x: 172, z: 32, sx: 22, sy: 14, sz: 22 },
      { x: 175, z: 88, sx: 24, sy: 16, sz: 24 },
      { x: 172, z: 148, sx: 24, sy: 18, sz: 24 },
      { x: -115, z: 174, sx: 26, sy: 18, sz: 18 },
      { x: -58, z: 174, sx: 24, sy: 18, sz: 16 },
      { x: 58, z: 174, sx: 24, sy: 18, sz: 16 },
      { x: 115, z: 174, sx: 26, sy: 18, sz: 18 }
    ];

    perimeterHills.forEach((h, idx) => {
      const mat = (h.x > 60) ? this.canyonRockMat : ((h.z > 165) ? this.darkStoneMat : this.hillGrassMat);
      const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), mat);
      hill.position.set(h.x, h.sy * 0.35, h.z);
      hill.scale.set(h.sx, h.sy, h.sz);
      hill.rotation.y = idx * 0.7;
      hill.receiveShadow = true;
      this.group.add(hill);
      this.hills.push(hill);
    });
  }

  buildRoadNetworkAndFences() {
    // Render crisp continuous Ribbon Paths along all ROADS in WorldMapConfig
    const roads = (window.WorldMapConfig && window.WorldMapConfig.ROADS) ? window.WorldMapConfig.ROADS : [];
    roads.forEach(road => {
      for (let i = 0; i < road.points.length - 1; i++) {
        const [x1, z1] = road.points[i];
        const [x2, z2] = road.points[i + 1];
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.sqrt(dx * dx + dz * dz);
        const angle = Math.atan2(dx, dz);

        const segGeo = new THREE.PlaneGeometry(road.width, len);
        segGeo.rotateX(-Math.PI / 2);
        const seg = new THREE.Mesh(segGeo, this.dirtPathMat);
        seg.position.set((x1 + x2) / 2, 0.08, (z1 + z2) / 2);
        seg.rotation.y = angle;
        seg.receiveShadow = true;
        this.group.add(seg);
      }
    });

    // Starter Guide Fences outside South Gate (x = +/-2.8, z = 16..42)
    for (let side of [-1, 1]) {
      const fx = side * 2.8;
      for (let z = 16; z <= 42; z += 4.5) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.2, 6), this.fenceMat);
        post.position.set(fx, 0.6, z);
        post.castShadow = true;
        this.group.add(post);

        if (z < 42) {
          const rail1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.6, 6), this.fenceMat);
          rail1.rotation.x = Math.PI / 2;
          rail1.position.set(fx, 0.45, z + 2.25);
          this.group.add(rail1);

          const rail2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.6, 6), this.fenceMat);
          rail2.rotation.x = Math.PI / 2;
          rail2.position.set(fx, 0.85, z + 2.25);
          this.group.add(rail2);
        }
      }
    }

    // Wooden Trail Signposts at Gate & Crossroads
    this.buildSignpost(2.2, 0, 16.5);
  }

  buildSignpost(x, y, z) {
    const postGroup = new THREE.Group();
    postGroup.position.set(x, y, z);

    const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 8), this.fenceMat);
    wood.position.y = 1.1;
    postGroup.add(wood);

    const sign1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.08), this.fenceMat);
    sign1.position.set(0.3, 1.8, 0);
    sign1.rotation.y = 0.15;
    postGroup.add(sign1);

    const sign2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 0.08), this.fenceMat);
    sign2.position.set(-0.3, 1.35, 0);
    sign2.rotation.y = -0.15;
    postGroup.add(sign2);

    this.group.add(postGroup);
  }

  buildCrystalRiverAndBridges() {
    const riverCfg = window.WorldMapConfig ? window.WorldMapConfig.RIVER : { zCenter: 93, halfWidth: 5.5 };
    const bridges = window.WorldMapConfig ? window.WorldMapConfig.BRIDGES : [];

    // 1. Sparkling Azure River spanning East-West across the kingdom (340m wide)
    const waterGeo = new THREE.PlaneGeometry(340, riverCfg.halfWidth * 2.15);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, this.riverMat);
    waterMesh.position.set(0, 0.02, riverCfg.zCenter);
    waterMesh.receiveShadow = true;
    this.group.add(waterMesh);

    // 2. Three Wide Bridges built with CC0 Kenney Nature Bridge GLBs + instant deck fallback
    bridges.forEach(b => {
      const bridgeGroup = new THREE.Group();
      bridgeGroup.position.set(b.x, 0, b.z);

      // Walkable deck & ramps visually aligned with WorldMapConfig.getHeightAt
      const deckMat = b.style === 'wood' ? this.fenceMat : this.ancientStoneMat;
      const centerSpan = new THREE.Mesh(new THREE.BoxGeometry(b.halfWidth * 1.9, 0.25, 9.2), deckMat);
      centerSpan.position.y = b.deckY - 0.12;
      centerSpan.castShadow = true;
      centerSpan.receiveShadow = true;
      bridgeGroup.add(centerSpan);

      // Sloped approach ramps on North (-z) & South (+z)
      for (let side of [-1, 1]) {
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(b.halfWidth * 1.9, 0.2, 4.2), deckMat);
        ramp.position.set(0, b.deckY * 0.5 - 0.04, side * 6.3);
        ramp.rotation.x = side * 0.18;
        ramp.receiveShadow = true;
        bridgeGroup.add(ramp);
      }

      // Guardrail Lantern Posts on bridge corners
      for (let lx of [-b.halfWidth + 0.3, b.halfWidth - 0.3]) {
        for (let lz of [-4.2, 4.2]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.4, 6), this.ancientStoneMat);
          post.position.set(lx, b.deckY + 0.6, lz);
          bridgeGroup.add(post);
        }
      }

      // Overlay authentic Kenney CC0 Bridge GLB flush with deckY height
      if (window.worldAssets) {
        const assetPath = b.style === 'wood' ? 'nature/bridge_wood.glb' : 'nature/bridge_stone.glb';
        window.worldAssets.spawnModel(assetPath, bridgeGroup, {
          pos: new THREE.Vector3(0, b.deckY - 0.72, 0),
          rotY: Math.PI / 2,
          scale: { x: 10.2, y: 1.8, z: b.halfWidth * 1.9 }
        });
      }

      this.group.add(bridgeGroup);
    });

    // 3. Riverside Spinning Watermill House at (15, 0, 88.2)
    const millGroup = new THREE.Group();
    millGroup.position.set(15, 0.05, 88.2);
    const millBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.0, 4.2), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9 }));
    millBody.position.y = 2.0;
    millBody.castShadow = true;
    millGroup.add(millBody);
    const millRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.2, 4), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.6 }));
    millRoof.position.y = 5.1;
    millRoof.rotation.y = Math.PI / 4;
    millGroup.add(millRoof);
    this.group.add(millGroup);

    if (window.worldAssets) {
      // Mount wheel inside a oriented pivot so spinning around local X dips cleanly into East-West river!
      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(0, 1.35, 2.35);
      wheelPivot.rotation.y = Math.PI / 2;
      millGroup.add(wheelPivot);
      window.worldAssets.spawnModel('town/watermill.glb', wheelPivot, {
        pos: new THREE.Vector3(0, 0, 0),
        scale: 1.65,
        onLoad: (wheel) => {
          this.animatedProps.push({ obj: wheel, axis: 'x', speed: 1.4 });
        }
      });
    }
  }

  buildWindmillFarm() {
    // Whispering Meadows Windmill Farm at (-24, 34)
    const farm = new THREE.Group();
    farm.position.set(-24, 0.06, 34);

    // Stone & Timber Windmill Tower (Matches Kenney windmill.glb sail blades!)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.7, 2.2, 8), this.ancientStoneMat);
    base.position.y = 1.1;
    base.castShadow = true;
    farm.add(base);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.2, 4.6, 8), new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.9 }));
    upper.position.y = 4.5;
    upper.castShadow = true;
    farm.add(upper);

    const dome = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 }));
    dome.position.y = 7.8;
    dome.castShadow = true;
    farm.add(dome);

    if (window.worldAssets) {
      // Pivot aligns local X axle straight forward (+Z); rotating child on X spins blades cleanly!
      const bladePivot = new THREE.Group();
      bladePivot.position.set(0, 5.2, 2.05);
      bladePivot.rotation.y = Math.PI / 2;
      farm.add(bladePivot);

      window.worldAssets.spawnModel('town/windmill.glb', bladePivot, {
        pos: new THREE.Vector3(0, 0, 0),
        scale: 1.65,
        onLoad: (blades) => {
          this.animatedProps.push({ obj: blades, axis: 'x', speed: 0.9 });
        }
      });
      window.worldAssets.spawnModel('town/cart_high.glb', farm, {
        pos: new THREE.Vector3(-4.2, 0, 2.5),
        rotY: 0.6,
        scale: 2.0
      });
      this.obstacles.push({ type: 'circle', x: -28.2, z: 36.5, radius: 1.5 });
      window.worldAssets.spawnModel('nature/sign.glb', farm, {
        pos: new THREE.Vector3(4.5, 0, 2.5),
        rotY: -0.4,
        scale: 5.5
      });
    }

    this.group.add(farm);
  }

  buildRuinsCrossroads() {
    // Ancient Mossy Archway Crossroads at (0, 0, 54)
    const ruins = new THREE.Group();
    ruins.position.set(0, 0, 54);

    for (let px of [-4.5, 4.5]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 1.4), this.ancientStoneMat);
      p.position.set(px, 2.6, 0);
      p.castShadow = true;
      p.receiveShadow = true;
      ruins.add(p);

      const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.8), this.runeMat);
      rune.position.set(px > 0 ? px - 0.71 : px + 0.71, 2.6, 0);
      rune.rotation.y = px > 0 ? -Math.PI / 2 : Math.PI / 2;
      ruins.add(rune);
    }

    const lintelLeft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.0, 1.4), this.ancientStoneMat);
    lintelLeft.position.set(-2.6, 5.4, 0);
    lintelLeft.rotation.z = -0.08;
    lintelLeft.castShadow = true;
    ruins.add(lintelLeft);

    const lintelRight = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.9, 1.4), this.ancientStoneMat);
    lintelRight.position.set(2.8, 5.3, 0);
    lintelRight.rotation.z = 0.06;
    lintelRight.castShadow = true;
    ruins.add(lintelRight);

    const fallen = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 1.3), this.ancientStoneMat);
    fallen.position.set(3.2, 0.55, 2.4);
    fallen.rotation.set(0.2, 0.4, 0.1);
    ruins.add(fallen);

    // 4-Way Directional Signpost
    const crossroadSign = new THREE.Group();
    crossroadSign.position.set(-2.5, 0, 2.8);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 8), this.fenceMat);
    post.position.y = 1.2;
    crossroadSign.add(post);

    const arrows = [
      { pos: [-0.7, 2.0, 0], rot: 0 },
      { pos: [0.7, 1.65, 0], rot: 0 },
      { pos: [0, 1.3, 0.5], rot: Math.PI / 2 }
    ];
    arrows.forEach(a => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.32, 0.08), this.fenceMat);
      plank.position.set(...a.pos);
      plank.rotation.y = a.rot;
      crossroadSign.add(plank);
    });

    ruins.add(crossroadSign);
    this.group.add(ruins);
  }

  buildSlimeMire() {
    // West Biome Sanctuary & King Slime Lagoon at (-105, 0, 68)
    const mire = new THREE.Group();
    mire.position.set(-105, 0, 68);

    const pool = new THREE.Mesh(new THREE.CylinderGeometry(18.0, 18.5, 0.08, 32), this.marshWaterMat);
    pool.position.y = 0.04;
    mire.add(pool);

    // Raised Wooden Walkways across Swamp
    for (let rot of [0, Math.PI / 2]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 32), this.fenceMat);
      board.position.y = 0.09;
      board.rotation.y = rot;
      board.receiveShadow = true;
      mire.add(board);
    }

    // Center Arena Stone Monolith Dais
    const island = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.2, 0.16, 16), this.marshGrassMat);
    island.position.y = 0.07;
    mire.add(island);

    // 8 Sunken Ancient Monoliths encircling Arena
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI * 2) / 8;
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.6, 1.4), this.ancientStoneMat);
      col.position.set(Math.sin(ang) * 15.5, 2.0, Math.cos(ang) * 15.5);
      col.rotation.set((Math.random() - 0.5) * 0.2, ang, (Math.random() - 0.5) * 0.2);
      col.castShadow = true;
      mire.add(col);

      const rMat = i % 2 === 0 ? this.runeMat : this.shroomCapEmerald;
      const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.8), rMat);
      rune.position.set(Math.sin(ang) * 14.7, 2.2, Math.cos(ang) * 14.7);
      rune.rotation.y = -ang;
      mire.add(rune);
    }

    // Giant Bioluminescent Toadstools + Kenney Mushrooms
    const shroomCoords = [
      { x: -13.5, z: -7.0, col: 'cyan', h: 4.5, r: 2.2 },
      { x: 13.0, z: -8.5, col: 'emerald', h: 5.0, r: 2.5 },
      { x: -11.5, z: 11.0, col: 'emerald', h: 3.8, r: 1.9 },
      { x: 12.5, z: 10.5, col: 'cyan', h: 5.2, r: 2.6 }
    ];

    shroomCoords.forEach(sc => {
      const shroom = new THREE.Group();
      shroom.position.set(sc.x, 0, sc.z);

      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, sc.h, 8), this.shroomStemMat);
      stalk.position.y = sc.h * 0.5;
      stalk.rotation.z = (sc.x < 0 ? 0.08 : -0.08);
      shroom.add(stalk);

      const cMat = sc.col === 'cyan' ? this.shroomCapCyan : this.shroomCapEmerald;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(sc.r, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), cMat);
      cap.position.y = sc.h;
      cap.scale.set(1.0, 0.65, 1.0);
      shroom.add(cap);

      mire.add(shroom);
    });

    if (window.worldAssets) {
      for (let ang = 0.4; ang < Math.PI * 2; ang += 1.2) {
        window.worldAssets.spawnModel('nature/mushroom_group.glb', mire, {
          pos: new THREE.Vector3(Math.sin(ang) * 16.5, 0.08, Math.cos(ang) * 16.5),
          rotY: ang,
          scale: 7.5
        });
      }
    }

    this.group.add(mire);
  }

  buildGoblinFortress() {
    // East Crimson Canyon & Goblin Warband Fortress at (105, 0, 68)
    const camp = new THREE.Group();
    camp.position.set(105, 0, 68);

    // 1. Spiked Wooden Palisade Perimeter (Radius 17m, open West Entrance facing Road!)
    for (let i = 0; i < 16; i++) {
      const ang = -Math.PI * 0.35 + (i * Math.PI * 1.45) / 15;
      const px = Math.sin(ang) * 17.0;
      const pz = Math.cos(ang) * 17.0;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 6), this.spikesMat);
      post.position.set(px, 1.6, pz);
      post.rotation.set((Math.random() - 0.5) * 0.12, 0, (Math.random() - 0.5) * 0.12);
      post.castShadow = true;
      camp.add(post);

      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.75, 6), this.spikesMat);
      spike.position.set(px, 3.4, pz);
      camp.add(spike);

      this.obstacles.push({ type: 'circle', x: 105 + px, z: 68 + pz, radius: 0.8 });
    }

    // 2. Fortress Watchtower at (114, 61 -> local 9, -7) built with Kenney Castle + Timber Fallback
    const tower = new THREE.Group();
    tower.position.set(9.0, 0, -7.0);
    for (let tx of [-1.3, 1.3]) {
      for (let tz of [-1.3, 1.3]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.6, 6), this.spikesMat);
        leg.position.set(tx, 2.3, tz);
        tower.add(leg);
      }
    }
    const platform = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 3.2), this.spikesMat);
    platform.position.y = 4.0;
    tower.add(platform);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.3, 4), this.spikesMat);
    canopy.position.y = 5.4;
    canopy.rotation.y = Math.PI / 4;
    tower.add(canopy);
    camp.add(tower);

    // 3. Central Warband Bonfire + Kenney CC0 Campfire & Tents!
    const flame = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), this.campfireFireMat);
    flame.position.set(0, 0.65, 0);
    camp.add(flame);

    const campLight = new THREE.PointLight(0xf97316, 2.2, 18);
    campLight.position.set(0, 1.6, 0);
    camp.add(campLight);

    if (window.worldAssets) {
      window.worldAssets.spawnModel('nature/campfire_stones.glb', camp, { pos: new THREE.Vector3(0, 0.08, 0), scale: 3.8 });
      window.worldAssets.spawnModel('nature/tent_open.glb', camp, { pos: new THREE.Vector3(-6, 0.08, -9), rotY: 0.6, scale: 5.2 });
      window.worldAssets.spawnModel('nature/tent_open.glb', camp, { pos: new THREE.Vector3(7, 0.08, 9), rotY: -2.4, scale: 5.2 });
      window.worldAssets.spawnModel('nature/tent_small.glb', camp, { pos: new THREE.Vector3(11, 0.08, 2), rotY: -1.5, scale: 4.5 });
      window.worldAssets.spawnModel('castle/flag_banner.glb', camp, { pos: new THREE.Vector3(9.0, 5.4, -7.0), scale: 3.2 });
      this.obstacles.push(
        { type: 'circle', x: 99, z: 59, radius: 2.2 },
        { type: 'circle', x: 112, z: 77, radius: 2.2 },
        { type: 'circle', x: 116, z: 70, radius: 1.6 }
      );
    }

    // 4. Skull Totems
    for (let sx of [-5.5, 5.5]) {
      const totem = new THREE.Group();
      totem.position.set(sx, 0, 3.5);
      const tPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.8, 6), this.spikesMat);
      tPost.position.y = 1.4;
      totem.add(tPost);
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), this.ancientStoneMat);
      skull.position.y = 2.9;
      totem.add(skull);
      camp.add(totem);
    }

    this.group.add(camp);
  }

  buildCitadelGatehouse() {
    // Monumental Dungeon Citadel Gatehouse at z = 168.5 guarding Entrance to Mystic Crystal Caverns!
    const gate = new THREE.Group();
    gate.position.set(0, 0.06, 168.5);

    // Fallback flanking stone towers (sized below tower_roof_high so nothing pokes through)
    for (let tx of [-6.0, 6.0]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, 6.8, 3.4), this.darkStoneMat);
      tower.position.set(tx, 3.4, 0);
      tower.castShadow = true;
      gate.add(tower);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), this.runeMat);
      gem.position.set(tx, 14.9, -1.8);
      gate.add(gem);
    }

    const headwall = new THREE.Mesh(new THREE.BoxGeometry(40, 8.0, 3.2), this.darkStoneMat);
    headwall.position.set(0, 9.5, 1.5);
    gate.add(headwall);

    // Mountain Cliff Curtain walls Left & Right so doorway (|x| <= 4) is the only entry
    for (let side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(84, 14, 4.0), this.darkStoneMat);
      wall.position.set(side * 48, 7.0, 1.2);
      gate.add(wall);
    }
    this.obstacles.push(
      { type: 'box', minX: -92, maxX: -4.2, minZ: 167.2, maxZ: 171.5 },
      { type: 'box', minX: 4.2, maxX: 92, minZ: 167.2, maxZ: 171.5 }
    );

    const portalLight = new THREE.PointLight(0xa855f7, 2.2, 22);
    portalLight.position.set(0, 4.2, -3.5);
    gate.add(portalLight);

    if (window.worldAssets) {
      for (let tx of [-6.0, 6.0]) {
        window.worldAssets.spawnModel('castle/tower_square.glb', gate, { pos: new THREE.Vector3(tx, 0, -1.8), scale: 5.5 });
        window.worldAssets.spawnModel('castle/tower_roof_high.glb', gate, { pos: new THREE.Vector3(tx, 7.1, -1.8), scale: 5.5 });
      }
      window.worldAssets.spawnModel('castle/gate.glb', gate, {
        pos: new THREE.Vector3(0, 0, -2.5),
        rotY: Math.PI / 2,
        scale: { x: 2.5, y: 8.2, z: 12.1 }
      });
    }

    this.group.add(gate);
  }

  buildInstancedForestAndRocks() {
    if (!window.worldAssets) return;
    const getH = window.WorldMapConfig ? window.WorldMapConfig.getHeightAt : () => 0.05;
    const isRoad = window.WorldMapConfig ? window.WorldMapConfig.isOnRoad : () => false;

    const oaks = [];
    const detailedTrees = [];
    const darkOaks = [];
    const fallOaks = [];
    const pines = [];
    const rocks = [];
    const tallRocks = [];
    const stumps = [];
    const flowers = [];
    const purpleFlowers = [];

    // Seeded pseudo-random so EVERY multiplayer friend sees the exact same trees in the exact same places!
    let seed = 421337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const isClear = (x, z) => {
      if (z < 20 || z > 162) return false;
      if (Math.abs(z - 93) < 12) return false; // Riverbank clearance
      if (isRoad(x, z)) return false;
      // Keep major arenas clear
      if ((x + 105) ** 2 + (z - 68) ** 2 < 24 ** 2) return false;
      if ((x - 105) ** 2 + (z - 68) ** 2 < 24 ** 2) return false;
      if ((x + 24) ** 2 + (z - 34) ** 2 < 14 ** 2) return false;
      if (x * x + (z - 54) ** 2 < 14 ** 2) return false;
      if (Math.abs(x) < 18 && z > 142) return false;
      return true;
    };

    // Place 150 trees across Biomes (Starter Oaks, West Dark Mistwood, East Autumn Canyon, South Pines)
    for (let i = 0; i < 240; i++) {
      const x = -155 + rand() * 310;
      const z = 20 + rand() * 142;
      if (!isClear(x, z)) continue;

      const y = getH(x, z);
      const rotY = rand() * Math.PI * 2;
      const scale = 4.2 + rand() * 2.2;
      const item = { pos: new THREE.Vector3(x, y - 0.05, z), rotY, scale };

      if (x < -48 && z < 86) {
        if (rand() < 0.65) darkOaks.push(item);
        else pines.push(item);
      } else if (x > 48 && z < 86) {
        fallOaks.push(item);
      } else if (z > 98) {
        if (rand() < 0.7) pines.push(item);
        else oaks.push(item);
      } else {
        if (rand() < 0.35) detailedTrees.push(item);
        else oaks.push(item);
      }
      this.obstacles.push({ type: 'circle', x, z, radius: 1.15 });
    }

    // Place 65 natural rocks, tall boulders & tree stumps
    for (let i = 0; i < 95; i++) {
      const x = -158 + rand() * 316;
      const z = 22 + rand() * 140;
      if (!isClear(x, z)) continue;
      const y = getH(x, z);
      const rRoll = rand();
      const s = 2.2 + rand() * 2.5;
      const item = { pos: new THREE.Vector3(x, y - 0.08, z), rotY: rand() * Math.PI * 2, scale: s };
      if (rRoll < 0.25) tallRocks.push(item);
      else if (rRoll < 0.42) stumps.push({ pos: new THREE.Vector3(x, y - 0.04, z), rotY: rand() * Math.PI * 2, scale: 3.4 });
      else rocks.push(item);
      this.obstacles.push({ type: 'circle', x, z, radius: rRoll < 0.42 && rRoll >= 0.25 ? 0.75 : 1.1 });
    }

    // Place 110 yellow & purple wildflowers
    for (let i = 0; i < 140; i++) {
      const x = -145 + rand() * 290;
      const z = 18 + rand() * 68;
      if (isRoad(x, z) || Math.abs(z - 93) < 8) continue;
      const y = getH(x, z);
      const fItem = { pos: new THREE.Vector3(x, y, z), rotY: rand() * Math.PI * 2, scale: 1.8 + rand() * 0.9 };
      if (rand() < 0.42) purpleFlowers.push(fItem);
      else flowers.push(fItem);
    }

    window.worldAssets.spawnInstanced('nature/tree_oak.glb', oaks, this.group);
    window.worldAssets.spawnInstanced('nature/tree_detailed.glb', detailedTrees, this.group);
    window.worldAssets.spawnInstanced('nature/tree_oak_dark.glb', darkOaks, this.group);
    window.worldAssets.spawnInstanced('nature/tree_oak_fall.glb', fallOaks, this.group);
    window.worldAssets.spawnInstanced('nature/tree_pine.glb', pines, this.group);
    window.worldAssets.spawnInstanced('nature/rock_large.glb', rocks, this.group);
    window.worldAssets.spawnInstanced('nature/rock_tall.glb', tallRocks, this.group);
    window.worldAssets.spawnInstanced('nature/stump.glb', stumps, this.group);
    window.worldAssets.spawnInstanced('nature/flower_yellow.glb', flowers, this.group, { castShadow: false });
    window.worldAssets.spawnInstanced('nature/flower_purple.glb', purpleFlowers, this.group, { castShadow: false });
    window.worldAssets.spawnModel('nature/sign.glb', this.group, { pos: new THREE.Vector3(-4.2, 0.06, 51.0), rotY: 0.4, scale: 5.5 });
  }

  loadOutpostNPCs() {
    if (typeof THREE.GLTFLoader === 'undefined' || !window.WorldMapConfig || !window.WorldMapConfig.OUTPOST_NPCS) return;
    const loader = new THREE.GLTFLoader();
    const npcModels = {
      miller_thomas: { path: 'assets/models/human/male.glb', keep: ['Knight_Body', 'Knight_Head', 'Knight_ArmLeft', 'Knight_ArmRight', 'Knight_LegLeft', 'Knight_LegRight'] },
      ranger_kaelen: { path: 'assets/models/elf/male.glb', keep: ['Mage_Body', 'Mage_Head', 'Mage_ArmLeft', 'Mage_ArmRight', 'Mage_LegLeft', 'Mage_LegRight', 'Mage_Cape', 'Mage_Hat', '2H_Staff'] }
    };

    window.WorldMapConfig.OUTPOST_NPCS.forEach(cfg => {
      const mCfg = npcModels[cfg.id];
      if (!mCfg) return;
      loader.load(mCfg.path, (gltf) => {
        const model = gltf.scene;
        model.traverse(c => {
          if (c.isMesh || c.isSkinnedMesh) {
            c.visible = mCfg.keep.includes(c.name);
            c.castShadow = true;
            c.receiveShadow = true;
          }
        });
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const s = 1.9 / (size.y || 1);
        model.scale.set(s, s, s);
        model.position.set(-center.x * s, -box.min.y * s, -center.z * s);

        const container = new THREE.Group();
        container.position.set(cfg.x, cfg.y, cfg.z);
        container.rotation.y = cfg.rotY || 0;
        container.add(model);

        const qDot = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.18, 0),
          new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 1.5 })
        );
        qDot.position.y = 2.45;
        container.add(qDot);

        if (gltf.animations && gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(model);
          const idle = gltf.animations.find(a => a.name === 'Idle') || gltf.animations[0];
          if (idle) mixer.clipAction(idle).play();
          this.outpostMixers.push(mixer);
        }

        this.group.add(container);
        this.outpostNPCs[cfg.id] = { container, qDot, cfg };
      });
    });
  }

  getCollisionObstacles() {
    return this.obstacles || [];
  }

  buildTreasureChests() {
    if (!window.WorldMapConfig || !window.WorldMapConfig.TREASURE_CHESTS || !window.worldAssets) return;
    window.WorldMapConfig.TREASURE_CHESTS.forEach(c => {
      if (c.zone !== 'dungeon') {
        const g = window.worldAssets.createTreasureChestMesh(c, this.group, null);
        this.chestEntries.push({ id: c.id, group: g });
      }
    });
  }

  registerChests(combatSystem) {
    if (!combatSystem || !combatSystem.registerChestVisual) return;
    this.chestEntries.forEach(entry => {
      combatSystem.registerChestVisual(entry.id, entry.group);
    });
  }

  buildWindParticles() {
    const count = 110;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 240;
      pos[i * 3 + 1] = 0.8 + Math.random() * 8;
      pos[i * 3 + 2] = 16 + Math.random() * 145;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xfef08a, size: 0.4, transparent: true, opacity: 0.72 });
    this.windParticles = new THREE.Points(geo, mat);
    this.group.add(this.windParticles);
  }

  update(delta) {
    // Animate Windmill Sails, River Watermill Wheel & Outpost NPCs
    for (let i = 0; i < this.animatedProps.length; i++) {
      const p = this.animatedProps[i];
      if (p.obj) {
        p.obj.rotation[p.axis] += p.speed * delta;
      }
    }
    if (this.outpostMixers) {
      for (let i = 0; i < this.outpostMixers.length; i++) {
        this.outpostMixers[i].update(delta);
      }
    }
    const pPos = (window.gameHUD && window.gameHUD.playerController) ? window.gameHUD.playerController.position : null;
    if (this.outpostNPCs) {
      Object.values(this.outpostNPCs).forEach(npc => {
        if (npc.qDot) npc.qDot.rotation.y += delta * 2.2;
        if (pPos && npc.container.position.distanceTo(pPos) < 4.5) {
          npc.container.rotation.y = Math.atan2(pPos.x - npc.container.position.x, pPos.z - npc.container.position.z);
        }
      });
    }

    // Subtle Flowing River Texture Animation
    if (this.riverWaterTex) {
      this.riverWaterTex.offset.x += delta * 0.35;
    }

    if (this.windParticles) {
      const pos = this.windParticles.geometry.attributes.position.array;
      const count = pos.length / 3;
      for (let i = 0; i < count; i++) {
        pos[i * 3] += Math.sin(Date.now() * 0.001 + i) * delta * 0.45;
        pos[i * 3 + 1] += Math.sin(Date.now() * 0.002 + i) * delta * 0.2;
        pos[i * 3 + 2] += delta * 1.6;
        if (pos[i * 3 + 2] > 165) {
          pos[i * 3 + 2] = 16;
        }
      }
      this.windParticles.geometry.attributes.position.needsUpdate = true;
    }
  }

  getGroundMeshes() {
    return [this.plainsMesh, ...(this.hills || [])].filter(Boolean);
  }
}

window.WhisperingPlains = WhisperingPlains;
