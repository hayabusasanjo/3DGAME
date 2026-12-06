// WorldMapConfig.js - Single Source of Truth for the Kingdom of Aetheria World Map
// Coordinates terrain heightmap, organized biomes, road network, river & bridges,
// safezones, treasure chests, waystones, and synchronized multiplayer monsters.
// Works cleanly in BOTH Browser (window.WorldMapConfig) and Node.js server (module.exports).

(function (globalScope) {
  const WORLD_BOUNDS = {
    openMinX: -165,
    openMaxX: 165,
    openMinZ: -26,
    openMaxZ: 170,
    dungeonGateZ: 170,
    dungeonMinZ: 172,
    dungeonMaxZ: 288
  };

  // Safezone Sanctuaries (Town & Guild cannot be entered by monsters)
  const SAFEZONES = [
    { id: 'capital_plaza', type: 'box', minX: -24, maxX: 24, minZ: -26, maxZ: 15.0 }
  ];

  // Organized World Regions (Used by HUD banners, Fog/Atmosphere, BGM & Full World Map)
  const ZONES = [
    {
      id: 'guild',
      name: "🏰 ADVENTURER'S GUILD HALL",
      sub: 'Grand Reception & Tavern (Safe Zone)',
      shortName: 'Guild Hall',
      levelRange: 'Safe',
      color: '#fbbf24',
      bgm: 'town',
      bounds: { minX: -7.0, maxX: 7.0, minZ: -24.5, maxZ: -9.8 }
    },
    {
      id: 'town',
      name: '🏰 AETHERIA: CAPITAL PLAZA',
      sub: 'Town Center • Shops & Forge (Safe Zone)',
      shortName: 'Aetheria Capital',
      levelRange: 'Safe',
      color: '#38bdf8',
      bgm: 'town',
      bounds: { minX: -24, maxX: 24, minZ: -26, maxZ: 15.0 }
    },
    {
      id: 'dungeon',
      name: '🕳️ MYSTIC CRYSTAL CAVERNS',
      sub: 'Subterranean Citadel • Boss Sanctum (Lv. 6-10)',
      shortName: 'Mystic Caverns',
      levelRange: 'Lv. 6-10',
      color: '#c084fc',
      bgm: 'dungeon',
      bounds: { minX: -32, maxX: 32, minZ: 171.5, maxZ: 292 }
    },
    {
      id: 'mire',
      name: '🐸 EMERALD MISTWOOD & SLIME MIRE',
      sub: 'Western Wetlands • King Slime Hollow (Lv. 3-5)',
      shortName: 'Slime Mire',
      levelRange: 'Lv. 3-5',
      color: '#10b981',
      bgm: 'plains',
      bounds: { minX: -168, maxX: -48, minZ: 15, maxZ: 168 }
    },
    {
      id: 'ridge',
      name: '⛺ CRIMSON CANYON & GOBLIN FORTRESS',
      sub: 'Eastern Highlands • Warband Outpost (Lv. 5-7)',
      shortName: 'Goblin Fortress',
      levelRange: 'Lv. 5-7',
      color: '#f59e0b',
      bgm: 'plains',
      bounds: { minX: 48, maxX: 168, minZ: 15, maxZ: 168 }
    },
    {
      id: 'highlands',
      name: '⛰️ SILVERSTREAM & CITADEL PASS',
      sub: 'Southern Frontier • Dungeon Gatehouse (Lv. 5-8)',
      shortName: 'Citadel Pass',
      levelRange: 'Lv. 5-8',
      color: '#60a5fa',
      bgm: 'plains',
      bounds: { minX: -48, maxX: 48, minZ: 88, maxZ: 171.5 }
    },
    {
      id: 'plains',
      name: '🌾 SUNLIT WHISPERING MEADOWS',
      sub: 'Starter Hunting Fields & Windmill Farm (Lv. 1-4)',
      shortName: 'Whispering Meadows',
      levelRange: 'Lv. 1-4',
      color: '#22c55e',
      bgm: 'plains',
      bounds: { minX: -48, maxX: 48, minZ: 15, maxZ: 88 }
    }
  ];

  // River running East-West across the kingdom at z = 93
  const RIVER = {
    zCenter: 93,
    halfWidth: 5.5,
    bedY: -0.22
  };

  // 3 Organized Bridges spanning Crystal River
  const BRIDGES = [
    { id: 'bridge_west', x: -105, z: 93, halfWidth: 3.4, length: 16, deckY: 0.72, style: 'wood' },
    { id: 'bridge_center', x: 0, z: 93, halfWidth: 4.0, length: 16, deckY: 0.75, style: 'stone' },
    { id: 'bridge_east', x: 105, z: 93, halfWidth: 3.4, length: 16, deckY: 0.72, style: 'stone' }
  ];

  // Main Dirt/Cobble Roads (used for smooth height flattening + Minimap/World Map rendering)
  const ROADS = [
    // North-South Royal Highway: South Gate -> Crossroads -> Grand Bridge -> Dungeon Citadel
    { points: [[0, 14], [0, 169]], width: 4.4 },
    // West Trail: Crossroads (0, 54) -> Slime Mire Waystone (-82, 56) -> King Slime Arena (-105, 68) -> West Bridge (-105, 93) -> SW Lookout (-105, 130)
    { points: [[0, 54], [-82, 56], [-105, 68], [-105, 132]], width: 3.8 },
    // East Trail: Crossroads (0, 54) -> Goblin Waystone (82, 56) -> Goblin Citadel (105, 68) -> East Bridge (105, 93) -> SE Highlands (105, 130)
    { points: [[0, 54], [82, 56], [105, 68], [105, 132]], width: 3.8 },
    // Southern Riverbank Connector: (-105, 132) -> (0, 140) -> (105, 132)
    { points: [[-105, 132], [0, 140], [105, 132]], width: 3.4 }
  ];

  // Organized Waystone Fast-Travel Network (5 Strategic Destinations)
  const WAYSTONES = [
    {
      id: 'plaza',
      name: '🏰 Capital Town Plaza',
      sub: 'Safe Zone Hub • Shops & Adventurer Guild',
      short: 'Capital Hub',
      x: 8.5, y: 0.08, z: -1.0
    },
    {
      id: 'meadows',
      name: '🌻 Crossroads & Windmill Meadows',
      sub: 'Starter Hunting Field (Lv. 1-4)',
      short: 'Crossroads',
      x: -10.0, y: 0.06, z: 48.0
    },
    {
      id: 'mire',
      name: '🐸 Emerald Slime Mire',
      sub: 'West Wetlands & King Slime Hollow (Lv. 3-5)',
      short: 'Slime Mire',
      x: -82.0, y: 0.06, z: 56.0
    },
    {
      id: 'ridge',
      name: '⛺ Goblin Fortress Outpost',
      sub: 'East Crimson Canyon & Warchief Camp (Lv. 5-7)',
      short: 'Goblin Fort',
      x: 82.0, y: 0.06, z: 56.0
    },
    {
      id: 'caverns',
      name: '🕳️ Mystic Caverns Citadel',
      sub: 'Dungeon Gatehouse Entrance (Lv. 6-10)',
      short: 'Caverns Gate',
      x: -11.0, y: 0.06, z: 158.0
    }
  ];

  // Interactive Treasure Chests across the Kingdom & Dungeon
  const TREASURE_CHESTS = [
    { id: 'chest_windmill', name: 'Windmill Granary Chest', x: -29, z: 31, gold: 45, potions: 2, item: { id: 'chest_apple', name: 'Sweet Honey Apple', type: 'food', icon: '🍎', healHp: 30, healMp: 0, desc: 'Crisp orchard fruit (+30 HP).' }, tier: 'standard', zone: 'meadows' },
    { id: 'chest_mire', name: 'Sunken Mire Chest', x: -126, z: 72, gold: 85, potions: 2, item: { id: 'crimson_cloak', name: 'Swampstalker Cloak', slot: 'cape', icon: '🧣', rarity: 'rare', stats: { def: 8, mp: 30 }, desc: 'Enchanted mire-silk cape (+8 DEF, +30 Max MP).' }, tier: 'gold', zone: 'mire' },
    { id: 'chest_goblin', name: 'Goblin Warband Spoils', x: 124, z: 70, gold: 110, potions: 2, item: { id: 'warlord_ring', name: 'Canyon Fire Ring', slot: 'ring', icon: '💍', rarity: 'epic', stats: { atk: 14, mp: 20 }, desc: 'Fiery warband signet (+14 ATK, +20 Max MP).' }, tier: 'gold', zone: 'ridge' },
    { id: 'chest_highlands_w', name: 'Riverside Ruin Stash', x: -58, z: 132, gold: 70, potions: 2, item: null, tier: 'standard', zone: 'highlands' },
    { id: 'chest_highlands_e', name: 'Highland Watch Cache', x: 58, z: 132, gold: 75, potions: 2, item: null, tier: 'standard', zone: 'highlands' },
    { id: 'chest_cave_west', name: 'Crystal Spider Hoard', x: -22, z: 224, gold: 130, potions: 3, item: null, tier: 'gold', zone: 'dungeon' },
    { id: 'chest_cave_east', name: 'Ancient Crypt Vault', x: 22, z: 224, gold: 150, potions: 3, item: { id: 'crystal_circlet', name: 'Amethyst Royal Helm', slot: 'head', icon: '👑', rarity: 'epic', stats: { atk: 12, def: 12 }, desc: 'Ancient cavern crown (+12 ATK, +12 DEF).' }, tier: 'gold', zone: 'dungeon' },
    { id: 'chest_boss_sanctum', name: 'Golem Sovereign Reliquary', x: 0, z: 282, gold: 250, potions: 4, item: null, tier: 'gold', zone: 'dungeon' }
  ];

  // Open-World Outpost Side-Quest NPCs & Town Practice Targets
  const OUTPOST_NPCS = [
    {
      id: 'miller_thomas',
      name: 'Miller Thomas',
      badge: 'Whispering Meadows Windmill Keeper',
      x: -20.5, y: 0.06, z: 37.5, rotY: 0.6,
      questId: 'windmill_slime_purge'
    },
    {
      id: 'ranger_kaelen',
      name: 'Ranger Kaelen',
      badge: 'Citadel Frontier Scout',
      x: -10.5, y: 0.06, z: 162.5, rotY: 2.7,
      questId: 'citadel_scout_hunt'
    }
  ];

  const TRAINING_DUMMIES = [
    { id: 'dummy_east_1', name: 'Wooden Training Dummy', x: 8.6, z: -13.6, rotY: -0.4 },
    { id: 'dummy_west_1', name: 'Iron-Bound Training Dummy', x: -8.6, z: -13.6, rotY: 0.4 }
  ];

  // Unified Monster & Boss Spawns (Consumed by BOTH Client CombatSystem & Node Server!)
  const MONSTER_SPAWNS = [
    // 1. South Whispering Meadows (Lv. 1-3 Starter Field)
    { id: 'slime_azure_0', kind: 'slime_azure', name: 'Azure Slime', level: 1, maxHp: 55, attackPower: 8, x: -8, z: 28, isBoss: false },
    { id: 'slime_azure_1', kind: 'slime_azure', name: 'Azure Slime', level: 1, maxHp: 55, attackPower: 8, x: 9, z: 32, isBoss: false },
    { id: 'slime_azure_2', kind: 'slime_azure', name: 'Azure Slime', level: 2, maxHp: 65, attackPower: 9, x: -20, z: 42, isBoss: false },
    { id: 'slime_azure_3', kind: 'slime_azure', name: 'Azure Slime', level: 2, maxHp: 65, attackPower: 9, x: 20, z: 38, isBoss: false },
    { id: 'rabbit_0', kind: 'rabbit', name: 'Horned Rabbit', level: 3, maxHp: 80, attackPower: 12, x: -12, z: 48, isBoss: false },
    { id: 'rabbit_1', kind: 'rabbit', name: 'Horned Rabbit', level: 3, maxHp: 80, attackPower: 12, x: 14, z: 46, isBoss: false },
    { id: 'rabbit_2', kind: 'rabbit', name: 'Horned Rabbit', level: 3, maxHp: 85, attackPower: 13, x: 24, z: 66, isBoss: false },

    // 2. West Emerald Mistwood & Slime Mire Hollow (Lv. 3-5)
    { id: 'slime_emerald_0', kind: 'slime_emerald', name: 'Emerald Slime', level: 4, maxHp: 95, attackPower: 14, x: -84, z: 62, isBoss: false },
    { id: 'slime_emerald_1', kind: 'slime_emerald', name: 'Emerald Slime', level: 4, maxHp: 95, attackPower: 14, x: -96, z: 50, isBoss: false },
    { id: 'slime_emerald_2', kind: 'slime_emerald', name: 'Emerald Slime', level: 4, maxHp: 95, attackPower: 14, x: -120, z: 80, isBoss: false },
    { id: 'boss_king_slime', kind: 'king_slime', name: '👑 King Slime', level: 5, maxHp: 420, attackPower: 22, x: -105, z: 68, isBoss: true },

    // 3. East Crimson Canyon & Goblin Warband Fortress (Lv. 5-7)
    { id: 'goblin_0', kind: 'goblin', name: 'Goblin Scout', level: 5, maxHp: 150, attackPower: 24, x: 88, z: 60, isBoss: false },
    { id: 'goblin_1', kind: 'goblin', name: 'Goblin Scout', level: 5, maxHp: 150, attackPower: 24, x: 100, z: 54, isBoss: false },
    { id: 'goblin_2', kind: 'goblin', name: 'Goblin Raider', level: 5, maxHp: 165, attackPower: 26, x: 118, z: 78, isBoss: false },
    { id: 'goblin_3', kind: 'goblin', name: 'Goblin Raider', level: 6, maxHp: 175, attackPower: 27, x: 96, z: 82, isBoss: false },
    { id: 'boss_goblin_warchief', kind: 'goblin_warchief', name: '👑 GOBLIN WARCHIEF', level: 6, maxHp: 480, attackPower: 28, x: 112, z: 68, isBoss: true },

    // 4. South Highlands & Caverns Pass (Lv. 5-7)
    { id: 'rabbit_south_0', kind: 'rabbit', name: 'Highland Horned Rabbit', level: 5, maxHp: 110, attackPower: 16, x: -34, z: 120, isBoss: false },
    { id: 'goblin_south_0', kind: 'goblin', name: 'Goblin Vanguard', level: 6, maxHp: 175, attackPower: 26, x: 38, z: 124, isBoss: false },
    { id: 'slime_emerald_3', kind: 'slime_emerald', name: 'Highland Moss Slime', level: 5, maxHp: 125, attackPower: 18, x: -64, z: 124, isBoss: false },
    { id: 'goblin_gate_0', kind: 'goblin', name: 'Citadel Sentry Goblin', level: 6, maxHp: 185, attackPower: 28, x: 10, z: 148, isBoss: false },

    // 5. Mystic Crystal Caverns Multi-Room Dungeon (Lv. 6-10)
    { id: 'spider_0', kind: 'spider', name: 'Crystal Spider', level: 6, maxHp: 160, attackPower: 24, x: -16, z: 222, isBoss: false },
    { id: 'spider_1', kind: 'spider', name: 'Venom Crystal Spider', level: 6, maxHp: 170, attackPower: 25, x: -8, z: 208, isBoss: false },
    { id: 'goblin_cave', kind: 'goblin', name: 'Cave Goblin Berserker', level: 7, maxHp: 210, attackPower: 29, x: 16, z: 222, isBoss: false },
    { id: 'spider_2', kind: 'spider', name: 'Sanctum Crystal Weaver', level: 7, maxHp: 190, attackPower: 27, x: 8, z: 238, isBoss: false },
    { id: 'boss_golem', kind: 'golem', name: '👑 ANCIENT CRYSTAL GOLEM', level: 8, maxHp: 1400, attackPower: 22, x: 0, z: 268, isBoss: true }
  ];

  // Helper: Shortest distance from point (px, pz) to a polyline road segment
  function distToSegmentSq(px, pz, ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz;
    if (l2 === 0) return (px - ax) * (px - ax) + (pz - az) * (pz - az);
    let t = ((px - ax) * dx + (pz - az) * dz) / l2;
    t = Math.max(0, Math.min(1, t));
    const projX = ax + t * dx;
    const projZ = az + t * dz;
    return (px - projX) * (px - projX) + (pz - projZ) * (pz - projZ);
  }

  function isOnRoad(x, z) {
    for (let i = 0; i < ROADS.length; i++) {
      const road = ROADS[i];
      const hw = road.width * 0.55;
      const hwSq = hw * hw;
      for (let j = 0; j < road.points.length - 1; j++) {
        const p1 = road.points[j];
        const p2 = road.points[j + 1];
        if (distToSegmentSq(x, z, p1[0], p1[1], p2[0], p2[1]) <= hwSq) {
          return true;
        }
      }
    }
    return false;
  }

  // Deterministic O(1) Analytic Ground Height Function (100% matches terrain mesh + bridges!)
  function getHeightAt(x, z) {
    // 1. Inside Dungeon Realm (z >= 171)
    if (z >= 171) {
      // Boss Sanctum Circular Dais at (0, 268) radius 14.2m
      const dBossSq = x * x + (z - 268) * (z - 268);
      if (dBossSq <= 14.2 * 14.2) {
        const dBoss = Math.sqrt(dBossSq);
        if (dBoss <= 13.0) return 0.36;
        return 0.05 + (14.2 - dBoss) / 1.2 * 0.31;
      }
      return 0.05;
    }

    // 2. Inside Capital City Hub (z <= 14.8 && |x| <= 24)
    if (z <= 14.8 && Math.abs(x) <= 24.5) {
      if (z < -9.5 && Math.abs(x) < 7.0) return 0.06; // Guild Hall interior
      const rSq = x * x + z * z;
      if (rSq <= 14.5 * 14.5) return 0.125; // Cobblestone Plaza slab
      return 0.05;
    }

    // 3. Elevated Bridges across Crystal River
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      if (Math.abs(x - b.x) <= b.halfWidth && Math.abs(z - b.z) <= b.length * 0.5) {
        const distFromCenter = Math.abs(z - b.z);
        const flatSpan = 4.5;
        if (distFromCenter <= flatSpan) return b.deckY;
        const rampProgress = 1.0 - (distFromCenter - flatSpan) / (b.length * 0.5 - flatSpan);
        return Math.max(0.06, 0.06 + rampProgress * (b.deckY - 0.06));
      }
    }

    // 4. Crystal Riverbed Depression (z = 87.5 to 98.5)
    const riverDist = Math.abs(z - RIVER.zCenter);
    if (riverDist < RIVER.halfWidth) {
      const norm = riverDist / RIVER.halfWidth;
      // Smooth U-shaped river channel
      return 0.06 + (RIVER.bedY - 0.06) * (1.0 - norm * norm);
    }

    // 5. Flat Landmarks & Roads (smooth walking)
    if (isOnRoad(x, z)) return 0.06;

    // Windmill terrace (-24, 34)
    if ((x + 24) * (x + 24) + (z - 34) * (z - 34) < 12 * 12) return 0.06;

    // Ancient Crossroads Ruins (0, 54)
    if (x * x + (z - 54) * (z - 54) < 10 * 10) return 0.06;

    // Slime Mire Lagoon Arena (-105, 68) stays shallow flat marsh
    const mireDistSq = (x + 105) * (x + 105) + (z - 68) * (z - 68);
    if (mireDistSq < 26 * 26) {
      return 0.05;
    }

    // Goblin Fortress Arena (105, 68)
    const gobDistSq = (x - 105) * (x - 105) + (z - 68) * (z - 68);
    if (gobDistSq < 24 * 24) {
      return 0.08;
    }

    // Citadel Gate Plaza (0, 160)
    if (Math.abs(x) < 16 && z > 150) return 0.06;

    // 6. Rolling Terrain Hills outside flat corridors
    let h = Math.sin(x * 0.045) * Math.cos(z * 0.045) * 1.15;
    // Slight ridge elevation on East Goblin highlands
    if (x > 60 && z < 84) {
      h += Math.min(1.8, (x - 60) * 0.035);
    }
    // Gentle dampening near town & river banks so transitions are buttery smooth
    const bankFade = Math.min(1.0, Math.max(0.0, (riverDist - RIVER.halfWidth) / 8.0));
    const gateFade = z < 24 ? Math.max(0.0, (z - 15) / 9.0) : 1.0;

    return Math.max(0.05, 0.05 + h * bankFade * gateFade);
  }

  function isSafeZone(x, z) {
    for (let i = 0; i < SAFEZONES.length; i++) {
      const sz = SAFEZONES[i];
      if (x >= sz.minX && x <= sz.maxX && z >= sz.minZ && z <= sz.maxZ) {
        return true;
      }
    }
    return false;
  }

  function getZoneAt(x, z) {
    for (let i = 0; i < ZONES.length; i++) {
      const zone = ZONES[i];
      const b = zone.bounds;
      if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
        return zone;
      }
    }
    return ZONES[ZONES.length - 1];
  }

  const WorldMapConfig = {
    WORLD_BOUNDS,
    SAFEZONES,
    ZONES,
    RIVER,
    BRIDGES,
    ROADS,
    WAYSTONES,
    TREASURE_CHESTS,
    OUTPOST_NPCS,
    TRAINING_DUMMIES,
    MONSTER_SPAWNS,
    getHeightAt,
    isSafeZone,
    getZoneAt,
    isOnRoad
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = WorldMapConfig;
  }
  if (globalScope) {
    globalScope.WorldMapConfig = WorldMapConfig;
  }
})(typeof window !== 'undefined' ? window : globalThis);
