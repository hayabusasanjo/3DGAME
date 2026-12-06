// Dungeon.js - The Mystic Crystal Caverns (Subterranean Modular KayKit Dungeon Realm, z = 170 to 290)
// Upgraded with 100% Free CC0 KayKit Dungeon Remastered GLB architecture & InstancedMesh batching:
// Room 1: Torchlit Mine Vestibule -> Room 2: Twin Alcove Crystal Chasm -> Room 3: Obsidian Golem Boss Sanctum.

class MysticCaverns {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'MysticCaverns';
    this.crystals = [];
    this.torches = [];
    this.chestEntries = [];
    this.obstacles = [];

    this.initMaterials();
    this.buildSubterraneanShell();
    this.buildModularDungeonGLB();
    this.buildCrystalsAndRails();
    this.buildBossSanctum();
    this.buildTreasureChests();

    this.scene.add(this.group);
  }

  initMaterials() {
    const caveFloorTex = window.worldAssets ? window.worldAssets.getTiledTexture('cavern_floor', 14, 24) : null;

    this.caveRockMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.95,
      metalness: 0.08,
      flatShading: true,
      side: THREE.DoubleSide
    });

    this.caveCeilingMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.98,
      metalness: 0.04,
      side: THREE.DoubleSide
    });

    this.caveFloorMat = new THREE.MeshStandardMaterial({
      color: 0x263144,
      map: caveFloorTex,
      roughness: 0.85
    });

    this.dungeonStoneMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85,
      metalness: 0.15,
      flatShading: true
    });

    this.cyanCrystalMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.7,
      roughness: 0.1,
      metalness: 0.9
    });

    this.purpleCrystalMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 1.9,
      roughness: 0.1,
      metalness: 0.9
    });

    this.timberMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.85 });
    this.ironMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85, roughness: 0.3 });
    this.goldRuneMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 1.3,
      roughness: 0.3
    });
  }

  buildSubterraneanShell() {
    // 1. Continuous Subterranean Stone Floor spanning Room 1, Room 2 & Boss Sanctum (z: 170 to 292)
    const floorGeo = new THREE.PlaneGeometry(66, 124, 20, 28);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, this.caveFloorMat);
    floorMesh.position.set(0, 0.04, 231);
    floorMesh.receiveShadow = true;
    floorMesh.updateMatrixWorld(true);
    this.group.add(floorMesh);
    this.dungeonFloor = floorMesh;

    // 2. Complete Enclosing Obsidian Cavern Ceiling & Outer Walls (Zero External Light Bleed!)
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(68, 1.5, 126), this.caveCeilingMat);
    ceiling.position.set(0, 8.2, 231);
    this.group.add(ceiling);

    // Portal Veil Curtain just inside z = 171.2
    const veilMat = new THREE.MeshBasicMaterial({
      color: 0x1e1b4b,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide
    });
    const portalVeil = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 7.0), veilMat);
    portalVeil.position.set(0, 3.5, 171.2);
    this.group.add(portalVeil);

    // Outer backing rock walls so gaps never show sky
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(68, 10, 3), this.caveCeilingMat);
    backWall.position.set(0, 4.5, 291.5);
    this.group.add(backWall);

    // Strategic Dungeon Lighting (Warm torches + Cool cyan/amethyst magic fill)
    const lightConfigs = [
      { pos: [0, 5.2, 184], color: 0xf97316, int: 1.6, dist: 28 },
      { pos: [-16, 5.2, 224], color: 0x38bdf8, int: 1.5, dist: 30 },
      { pos: [16, 5.2, 224], color: 0xf97316, int: 1.5, dist: 30 },
      { pos: [0, 5.8, 240], color: 0xa855f7, int: 1.4, dist: 28 },
      { pos: [0, 6.2, 268], color: 0xc084fc, int: 2.2, dist: 38 }
    ];
    lightConfigs.forEach((lc, idx) => {
      const pl = new THREE.PointLight(lc.color, lc.int, lc.dist);
      pl.position.set(...lc.pos);
      this.group.add(pl);
      if (idx % 2 === 0) this.torches.push(pl);
      else this.crystals.push({ pLight: pl });
    });
  }

  buildModularDungeonGLB() {
    if (!window.worldAssets) return;

    const floorTiles = [];
    const grateTiles = [];
    const wallsArched = [];
    const wallsPillar = [];
    const wallsBroken = [];
    const pillarsDecor = [];
    const torchesLit = [];
    const torchesMounted = [];
    const banners = [];
    const crates = [];
    const barrels = [];

    // 1. Floor Tiles (4m x 4m grid)
    // Room 1 (z: 174..202, x: -12..+12)
    for (let z = 174; z <= 202; z += 4) {
      for (let x = -12; x <= 12; x += 4) {
        if (x === 0) {
          grateTiles.push({ pos: new THREE.Vector3(x, 0.08, z), rotY: 0, scale: 1.0 });
        } else {
          floorTiles.push({ pos: new THREE.Vector3(x, 0.08, z), rotY: ((x + z) % 8 === 0 ? 0 : Math.PI / 2), scale: 1.0 });
        }
      }
    }

    // Room 2: Twin Alcove Crystal Crossing (z: 206..246, x: -24..+24)
    for (let z = 206; z <= 246; z += 4) {
      for (let x = -24; x <= 24; x += 4) {
        if (Math.abs(x) === 4 && z % 8 === 2) {
          grateTiles.push({ pos: new THREE.Vector3(x, 0.08, z), rotY: 0, scale: 1.0 });
        } else {
          floorTiles.push({ pos: new THREE.Vector3(x, 0.08, z), rotY: ((x + z) % 8 === 0 ? Math.PI : 0), scale: 1.0 });
        }
      }
    }

    // 2. Room 1 Side Walls (x = +/-15.5, z = 174..202)
    for (let z = 174; z <= 202; z += 4) {
      for (let side of [-1, 1]) {
        const rot = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        const arr = (z % 8 === 2) ? wallsArched : wallsPillar;
        arr.push({ pos: new THREE.Vector3(side * 15.5, 0, z), rotY: rot, sx: 1.0, sy: 1.6, sz: 1.0 });
        if (z % 8 === 2) {
          torchesMounted.push({ pos: new THREE.Vector3(side * 14.4, 3.0, z), rotY: rot, scale: 1.25 });
        }
      }
    }

    // Transition Divider Walls at z = 204 (Room 1 -> Room 2 Portal with 8m wide open doorway)
    for (let x of [-22, -18, -14, -10, -6, 6, 10, 14, 18, 22]) {
      wallsPillar.push({ pos: new THREE.Vector3(x, 0, 204), rotY: 0, sx: 1.0, sy: 1.6, sz: 1.0 });
    }
    this.obstacles.push(
      { type: 'box', minX: -26, maxX: -4.1, minZ: 203.2, maxZ: 204.8 },
      { type: 'box', minX: 4.1, maxX: 26, minZ: 203.2, maxZ: 204.8 }
    );
    window.worldAssets.spawnModel('dungeon/wall_doorway.glb', this.group, {
      pos: new THREE.Vector3(0, 0, 204),
      scale: { x: 2.1, y: 1.7, z: 1.4 },
      onLoad: (m) => {
        const door = m.getObjectByName('wall_doorway_door');
        if (door) door.rotation.y = Math.PI * 0.55; // Swing heavy door wide open!
      }
    });

    // 3. Room 2 Outer Walls (x = +/-26.5, z = 206..246)
    const wallsGated = [];
    const wallsWindow = [];
    for (let z = 206; z <= 246; z += 4) {
      for (let side of [-1, 1]) {
        const rot = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        if (z === 222 || z === 226) {
          wallsGated.push({ pos: new THREE.Vector3(side * 26.5, 0, z), rotY: rot, sx: 1.0, sy: 1.6, sz: 1.0 });
        } else if (z % 16 === 2) {
          wallsWindow.push({ pos: new THREE.Vector3(side * 26.5, 0, z), rotY: rot, sx: 1.0, sy: 1.6, sz: 1.0 });
        } else {
          const arr = (z % 12 === 2) ? wallsBroken : wallsArched;
          arr.push({ pos: new THREE.Vector3(side * 26.5, 0, z), rotY: rot, sx: 1.0, sy: 1.6, sz: 1.0 });
        }
        if (z % 8 === 6) {
          torchesMounted.push({ pos: new THREE.Vector3(side * 25.4, 3.0, z), rotY: rot, scale: 1.25 });
        }
      }
    }

    // Divider Walls at z = 248 (Room 2 -> Room 3 Boss Sanctum Gateway)
    for (let x of [-22, -18, -14, -10, -6, 6, 10, 14, 18, 22]) {
      wallsArched.push({ pos: new THREE.Vector3(x, 0, 248), rotY: 0, sx: 1.0, sy: 1.7, sz: 1.0 });
    }
    this.obstacles.push(
      { type: 'box', minX: -26, maxX: -4.1, minZ: 247.2, maxZ: 248.8 },
      { type: 'box', minX: 4.1, maxX: 26, minZ: 247.2, maxZ: 248.8 }
    );
    window.worldAssets.spawnModel('dungeon/wall_doorway.glb', this.group, {
      pos: new THREE.Vector3(0, 0, 248),
      scale: { x: 2.2, y: 1.8, z: 1.5 },
      onLoad: (m) => {
        const door = m.getObjectByName('wall_doorway_door');
        if (door) door.rotation.y = Math.PI * 0.55; // Wide open Sanctum gate!
      }
    });

    // Architectural Corner Joins, Columns, Rubble & Lit Table Candles (Unused CC0 KayKit assets!)
    const corners = [
      { pos: new THREE.Vector3(-15.5, 0, 204), rotY: 0, scale: 1.6 },
      { pos: new THREE.Vector3(15.5, 0, 204), rotY: -Math.PI / 2, scale: 1.6 },
      { pos: new THREE.Vector3(-26.5, 0, 248), rotY: Math.PI / 2, scale: 1.6 },
      { pos: new THREE.Vector3(26.5, 0, 248), rotY: Math.PI, scale: 1.6 }
    ];
    const columns = [
      { pos: new THREE.Vector3(-8, 0.08, 182), rotY: 0, scale: 1.6 },
      { pos: new THREE.Vector3(8, 0.08, 182), rotY: 0, scale: 1.6 },
      { pos: new THREE.Vector3(-8, 0.08, 198), rotY: 0, scale: 1.6 },
      { pos: new THREE.Vector3(8, 0.08, 198), rotY: 0, scale: 1.6 }
    ];
    columns.forEach(col => this.obstacles.push({ type: 'circle', x: col.pos.x, z: col.pos.z, radius: 0.7 }));

    const rubbles = [
      { pos: new THREE.Vector3(-22, 0.08, 242), rotY: 0.5, scale: 0.85 },
      { pos: new THREE.Vector3(22, 0.08, 209), rotY: -0.7, scale: 0.85 }
    ];
    const candles = [
      { pos: new THREE.Vector3(18, 1.9, 223.2), rotY: 0, scale: 0.9 },
      { pos: new THREE.Vector3(18, 1.9, 224.8), rotY: 0.8, scale: 0.9 },
      { pos: new THREE.Vector3(-1.0, 1.32, 268), rotY: 0, scale: 1.0 },
      { pos: new THREE.Vector3(1.0, 1.32, 268), rotY: 0.5, scale: 1.0 }
    ];

    // 4. Grand Circular Perimeter Columns & Royal Banners in Boss Sanctum (Center (0, 268), Radius 19.5m)
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI * 2) / 12;
      if (Math.abs(Math.sin(ang)) < 0.3 && Math.cos(ang) < 0) continue; // Keep North entry doorway clear!
      const px = Math.sin(ang) * 19.2;
      const pz = 268 + Math.cos(ang) * 19.2;
      pillarsDecor.push({ pos: new THREE.Vector3(px, 0, pz), rotY: ang, scale: 1.35 });
      if (i % 2 === 0) {
        banners.push({ pos: new THREE.Vector3(Math.sin(ang) * 18.0, 2.2, 268 + Math.cos(ang) * 18.0), rotY: ang + Math.PI, scale: 1.3 });
      }
      torchesLit.push({ pos: new THREE.Vector3(Math.sin(ang) * 17.2, 0.4, 268 + Math.cos(ang) * 17.2), rotY: ang, scale: 1.25 });
    }

    // 5. Props in Vestibule & Crypt Alcoves (Crates, Barrels, Armory Table!)
    crates.push(
      { pos: new THREE.Vector3(-11, 0.08, 178), rotY: 0.4, scale: 0.9 },
      { pos: new THREE.Vector3(11, 0.08, 186), rotY: -0.5, scale: 0.9 },
      { pos: new THREE.Vector3(-12, 0.08, 198), rotY: 0.8, scale: 1.0 },
      { pos: new THREE.Vector3(23, 0.08, 214), rotY: 0.2, scale: 0.95 }
    );
    barrels.push(
      { pos: new THREE.Vector3(11.5, 0.08, 179), rotY: 0, scale: 0.85 },
      { pos: new THREE.Vector3(-12, 0.08, 194), rotY: 0.6, scale: 0.85 },
      { pos: new THREE.Vector3(20, 0.08, 232), rotY: -0.3, scale: 0.9 },
      { pos: new THREE.Vector3(-23, 0.08, 215), rotY: 0.4, scale: 0.9 }
    );

    // East Crypt Vault Banquet / Armory Table & Wall Shields
    window.worldAssets.spawnModel('dungeon/table_decorated.glb', this.group, {
      pos: new THREE.Vector3(18, 0.08, 224),
      rotY: Math.PI / 2,
      scale: 0.9
    });
    window.worldAssets.spawnModel('dungeon/banner_shield_blue.glb', this.group, {
      pos: new THREE.Vector3(25.2, 3.2, 224),
      rotY: -Math.PI / 2,
      scale: 1.4
    });

    // Flush ALL modular pieces through GPU InstancedMesh batches!
    window.worldAssets.spawnInstanced('dungeon/floor_tile_large.glb', floorTiles, this.group);
    window.worldAssets.spawnInstanced('dungeon/floor_tile_grate.glb', grateTiles, this.group);
    window.worldAssets.spawnInstanced('dungeon/wall_arched.glb', wallsArched, this.group);
    window.worldAssets.spawnInstanced('dungeon/wall_pillar.glb', wallsPillar, this.group);
    window.worldAssets.spawnInstanced('dungeon/wall_broken.glb', wallsBroken, this.group);
    window.worldAssets.spawnInstanced('dungeon/wall_gated.glb', wallsGated, this.group);
    window.worldAssets.spawnInstanced('dungeon/wall_window_gated.glb', wallsWindow, this.group);
    window.worldAssets.spawnInstanced('dungeon/wall_corner.glb', corners, this.group);
    window.worldAssets.spawnInstanced('dungeon/column.glb', columns, this.group);
    window.worldAssets.spawnInstanced('dungeon/rubble_large.glb', rubbles, this.group);
    window.worldAssets.spawnInstanced('dungeon/candle_lit.glb', candles, this.group, { castShadow: false });
    window.worldAssets.spawnInstanced('dungeon/pillar_decorated.glb', pillarsDecor, this.group);
    window.worldAssets.spawnInstanced('dungeon/torch_lit.glb', torchesLit, this.group, { castShadow: false });
    window.worldAssets.spawnInstanced('dungeon/torch_mounted.glb', torchesMounted, this.group, { castShadow: false });
    window.worldAssets.spawnInstanced('dungeon/banner_blue.glb', banners, this.group);
    window.worldAssets.spawnInstanced('dungeon/crates_stacked.glb', crates, this.group);
    window.worldAssets.spawnInstanced('dungeon/barrel_decorated.glb', barrels, this.group);
    crates.forEach(c => this.obstacles.push({ type: 'circle', x: c.pos.x, z: c.pos.z, radius: 1.1 }));
    barrels.forEach(b => this.obstacles.push({ type: 'circle', x: b.pos.x, z: b.pos.z, radius: 1.0 }));
    pillarsDecor.forEach(p => this.obstacles.push({ type: 'circle', x: p.pos.x, z: p.pos.z, radius: 1.1 }));
    this.obstacles.push({ type: 'box', minX: 16.5, maxX: 19.5, minZ: 221.8, maxZ: 226.2 });
  }

  getCollisionObstacles() {
    return this.obstacles || [];
  }

  buildCrystalsAndRails() {
    // 1. Glowing Bioluminescent Crystal Spires inside Room 2 Crystal Chasm & Room 3
    const crystalCoords = [
      { x: -16, z: 210, color: 'cyan', scale: 1.9 },
      { x: 16, z: 210, color: 'purple', scale: 1.9 },
      { x: -24, z: 224, color: 'purple', scale: 2.2 },
      { x: 24, z: 224, color: 'cyan', scale: 2.1 },
      { x: -12, z: 238, color: 'purple', scale: 1.8 },
      { x: 12, z: 238, color: 'cyan', scale: 1.8 },
      { x: 0, z: 285, color: 'purple', scale: 2.8 }
    ];

    crystalCoords.forEach(c => {
      const cluster = new THREE.Group();
      cluster.position.set(c.x, 0.08, c.z);
      cluster.scale.set(c.scale, c.scale, c.scale);
      const mat = c.color === 'purple' ? this.purpleCrystalMat : this.cyanCrystalMat;

      const mainSpire = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), mat);
      mainSpire.scale.set(0.65, 2.5, 0.65);
      mainSpire.position.y = 1.5;
      cluster.add(mainSpire);

      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), mat);
        shard.scale.set(0.5, 1.7, 0.5);
        shard.position.set(Math.sin(ang) * 0.8, 0.85, Math.cos(ang) * 0.8);
        shard.rotation.set(Math.sin(ang) * 0.35, 0, Math.cos(ang) * 0.35);
        cluster.add(shard);
      }

      this.crystals.push({ cluster });
      this.group.add(cluster);
    });

    // 2. Old Minecart Rails running through Vestibule (z: 174..200)
    const trackGeo = new THREE.BoxGeometry(0.12, 0.08, 26);
    for (let rx of [-0.9, 0.9]) {
      const rail = new THREE.Mesh(trackGeo, this.ironMat);
      rail.position.set(rx, 0.14, 187);
      this.group.add(rail);
    }
    const tieGeo = new THREE.BoxGeometry(2.3, 0.09, 0.28);
    for (let tz = 175; tz <= 199; tz += 2.2) {
      const tie = new THREE.Mesh(tieGeo, this.timberMat);
      tie.position.set(0, 0.09, tz);
      this.group.add(tie);
    }

    // Broken Wooden Minecart with Crystal Ore
    const cart = new THREE.Group();
    cart.position.set(-1.2, 0.55, 190);
    cart.rotation.y = 0.35;
    cart.add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 1.4), this.timberMat));
    const ore = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), this.purpleCrystalMat);
    ore.position.y = 0.52;
    cart.add(ore);
    this.group.add(cart);
  }

  buildBossSanctum() {
    // Obsidian Boss Sanctum Dais centered at (0, 0, 268)
    const sanctumGroup = new THREE.Group();
    sanctumGroup.position.set(0, 0, 268);

    const dais = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 14.5, 0.35, 32), this.dungeonStoneMat);
    dais.position.y = 0.175;
    dais.receiveShadow = true;
    sanctumGroup.add(dais);

    const runeRing = new THREE.Mesh(new THREE.RingGeometry(12.2, 13.4, 32), this.goldRuneMat);
    runeRing.position.y = 0.37;
    runeRing.rotation.x = -Math.PI / 2;
    sanctumGroup.add(runeRing);

    const altar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 1.7), this.dungeonStoneMat);
    altar.position.set(0, 0.72, 0);
    sanctumGroup.add(altar);

    const altarRelic = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), this.cyanCrystalMat);
    altarRelic.position.set(0, 1.65, 0);
    sanctumGroup.add(altarRelic);

    this.group.add(sanctumGroup);
  }

  buildTreasureChests() {
    if (!window.WorldMapConfig || !window.WorldMapConfig.TREASURE_CHESTS || !window.worldAssets) return;
    window.WorldMapConfig.TREASURE_CHESTS.forEach(c => {
      if (c.zone === 'dungeon') {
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

  getGroundMeshes() {
    return [this.dungeonFloor].filter(Boolean);
  }

  update(delta) {
    const time = Date.now() * 0.003;
    if (this.crystals) {
      this.crystals.forEach((c, idx) => {
        if (c.pLight) {
          c.pLight.intensity = 1.6 + Math.sin(time + idx) * 0.35;
        }
      });
    }
    if (this.torches) {
      this.torches.forEach((t, idx) => {
        t.intensity = 1.45 + Math.sin(Date.now() * 0.015 + idx) * 0.3;
      });
    }
  }
}

window.MysticCaverns = MysticCaverns;
