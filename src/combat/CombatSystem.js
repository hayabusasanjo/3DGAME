// CombatSystem.js - Complete Real-Time Action RPG Combat Engine
// Manages player stats, anime weapon visual slash arcs & magic projectiles,
// monster hitboxes, loot drop pickups, floating damage, and Level Up fanfare!

class CombatSystem {
  constructor(scene, camera, playerController, damageSystem) {
    this.scene = scene;
    this.camera = camera;
    this.playerController = playerController;
    this.damageSystem = damageSystem;

    // Player Combat Stats
    this.level = 1;
    this.exp = 0;
    this.expNext = 100;
    this.hp = 100;
    this.maxHp = 100;
    this.mp = 50;
    this.maxMp = 50;
    this.gold = 0;
    this.potions = 2; // Start with 2 Healing Potions
    this.inventory = {};
    this.questSystem = null;

    this.attackPower = 24;
    this.tempBuffAtk = 0;
    this.isAttacking = false;
    this.attackCooldown = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.cameraShakeTime = 0;
    this.cameraShakeIntensity = 0;

    // Active entities
    this.monsters = [];
    this.boss = null;
    this.warchiefBoss = null;
    this.dungeonBoss = null;
    this.openedChests = new Set();
    this.chestMeshes = new Map();
    this.trainingDummies = [];
    this.siegeRaiders = new Map();
    this.telegraphs = [];
    this.projectiles = [];
    this.lootDrops = [];
    this.slashEffects = [];
    this.levelUpEffects = [];

    this.setupSlashMaterials();
    this.spawnPlainsMonsters();
    this.spawnTrainingDummies();
    this.hookPlayerAttack();
    this.bindPotionHotbar();

    window.combatSystem = this;
    window.gameCombat = this;
  }

  getTotalAtk() {
    return (this.attackPower || 24) + (this.bonusEquipmentAtk || 0) + (this.tempBuffAtk || 0);
  }

  triggerScreenShake(intensity = 0.22, duration = 0.22) {
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, intensity);
    this.cameraShakeTime = Math.max(this.cameraShakeTime, duration);
  }

  getMonsterById(id) {
    if (!this.monsters) return null;
    return this.monsters.find(m => m.id === id);
  }

  setQuestSystem(questSystem) {
    this.questSystem = questSystem;
  }

  bindPotionHotbar() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Digit1' || e.code === 'Numpad1') {
        this.usePotion();
      }
    });
  }

  usePotion() {
    if ((this.potions || 0) <= 0) return false;
    if (this.hp >= this.maxHp) return false;

    this.potions--;
    const healAmt = 50;
    this.hp = Math.min(this.maxHp, this.hp + healAmt);
    this.damageSystem.spawnNumber(this.playerController.position.clone().add(new THREE.Vector3(0, 1.4, 0)), healAmt, 'heal');

    if (window.soundFX) window.soundFX.playLoot();

    // Spawn green healing sparkle ring
    this.damageSystem.spawnHitSparks(this.playerController.position, 0x10b981);
    return true;
  }

  setRace(race) {
    this.race = race;
    if (race === 'human') {
      this.attackPower = 26; // Balanced Knight
    } else if (race === 'elf') {
      this.attackPower = 34; // High Magic Burst
    } else if (race === 'dwarf') {
      this.attackPower = 40; // Heavy Berserker Cleave
    } else if (race === 'beastman') {
      this.attackPower = 22; // Agile Dual Blades
    }
  }

  setupSlashMaterials() {
    // Glowing Arc Material for Melee Swings
    this.slashMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });

    // Magic Missile Material
    this.magicOrbMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.2,
      roughness: 0.1
    });
  }

  spawnPlainsMonsters() {
    // Clean up any existing monsters to guarantee no duplicate spawns
    if (this.monsters && this.monsters.length > 0) {
      this.monsters.forEach(m => {
        if (m.group && m.group.parent) m.group.parent.remove(m.group);
      });
      this.monsters = [];
    }
    this.boss = null;
    this.warchiefBoss = null;
    this.dungeonBoss = null;

    const spawns = (window.WorldMapConfig && window.WorldMapConfig.MONSTER_SPAWNS) ? window.WorldMapConfig.MONSTER_SPAWNS : [];
    const getH = (x, z) => (window.WorldMapConfig ? window.WorldMapConfig.getHeightAt(x, z) : 0.05);

    spawns.forEach(s => {
      const pos = new THREE.Vector3(s.x, getH(s.x, s.z), s.z);
      let m = null;
      const cfg = { id: s.id, name: s.name, level: s.level, maxHp: s.maxHp, attackPower: s.attackPower, spawnPos: pos };

      if (s.kind === 'slime_azure') {
        m = new SlimeMonster(this.scene, this.damageSystem, { ...cfg, type: 'azure' });
      } else if (s.kind === 'slime_emerald') {
        m = new SlimeMonster(this.scene, this.damageSystem, { ...cfg, type: 'emerald' });
      } else if (s.kind === 'rabbit') {
        m = new HornedRabbitMonster(this.scene, this.damageSystem, cfg);
      } else if (s.kind === 'king_slime') {
        m = new KingSlimeBoss(this.scene, this.damageSystem, cfg);
        this.boss = m;
      } else if (s.kind === 'goblin') {
        m = new GoblinScoutMonster(this.scene, this.damageSystem, cfg);
      } else if (s.kind === 'goblin_warchief') {
        m = new GoblinWarchiefBoss(this.scene, this.damageSystem, cfg);
        this.warchiefBoss = m;
      } else if (s.kind === 'spider') {
        m = new CrystalSpiderMonster(this.scene, this.damageSystem, cfg);
      } else if (s.kind === 'golem') {
        m = new AncientCrystalGolemBoss(this.scene, this.damageSystem, cfg);
        this.dungeonBoss = m;
      }

      if (m) {
        m.id = s.id;
        m.onDeath = (deadM) => this.handleMonsterDeath(deadM);
        this.monsters.push(m);
      }
    });
  }

  registerChestVisual(chestId, rootGroup) {
    this.chestMeshes.set(chestId, rootGroup);
    if (this.openedChests.has(chestId)) {
      this.markChestOpenedVisual(chestId);
    }
  }

  markChestOpenedVisual(chestId) {
    const chestObj = this.chestMeshes.get(chestId);
    if (chestObj) {
      const beacon = chestObj.getObjectByName('chest_beacon');
      if (beacon) beacon.visible = false;
      const lid = chestObj.getObjectByName('chest_lid');
      if (lid) lid.rotation.x = -0.85;
    }
  }

  spawnTrainingDummies() {
    const list = (window.WorldMapConfig && window.WorldMapConfig.TRAINING_DUMMIES) ? window.WorldMapConfig.TRAINING_DUMMIES : [];
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.9 });
    const targetMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 });

    list.forEach(cfg => {
      const g = new THREE.Group();
      const gy = window.WorldMapConfig ? window.WorldMapConfig.getHeightAt(cfg.x, cfg.z) : 0.05;
      g.position.set(cfg.x, gy, cfg.z);
      g.rotation.y = cfg.rotY || 0;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.9, 8), woodMat);
      post.position.y = 0.95;
      post.castShadow = true;
      g.add(post);

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.85, 10), strawMat);
      torso.position.y = 1.25;
      torso.castShadow = true;
      g.add(torso);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.35, 6), woodMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.y = 1.45;
      g.add(arm);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), strawMat);
      head.position.y = 1.85;
      g.add(head);

      const badge = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), targetMat);
      badge.position.set(0, 1.28, 0.30);
      g.add(badge);

      this.scene.add(g);
      this.trainingDummies.push({
        id: cfg.id,
        name: cfg.name,
        group: g,
        position: g.position.clone(),
        wobble: 0
      });
    });
  }

  getNearbyChest(playerPos) {
    if (!window.WorldMapConfig || !window.WorldMapConfig.TREASURE_CHESTS) return null;
    for (let c of window.WorldMapConfig.TREASURE_CHESTS) {
      if (this.openedChests.has(c.id)) continue;
      const cy = window.WorldMapConfig.getHeightAt(c.x, c.z);
      const dx = playerPos.x - c.x;
      const dz = playerPos.z - c.z;
      const dy = playerPos.y - cy;
      if (dx * dx + dz * dz < 9.0 && Math.abs(dy) < 3.0) {
        return c;
      }
    }
    return null;
  }

  openChest(chestCfg) {
    if (!chestCfg || this.openedChests.has(chestCfg.id)) return false;

    // Lock Final Sanctum Reliquary until Ancient Crystal Golem is slain!
    if (chestCfg.id === 'chest_boss_sanctum' && this.dungeonBoss && !this.dungeonBoss.isDead) {
      if (window.gameHUD) {
        window.gameHUD.showSimpleToast('🔒 Vanquish the Ancient Crystal Golem first to unseal the Sovereign Reliquary!');
      }
      return false;
    }

    this.openedChests.add(chestCfg.id);
    this.gold += chestCfg.gold || 0;
    this.potions = (this.potions || 0) + (chestCfg.potions || 0);

    if (chestCfg.item && window.gameHUD && window.gameHUD.inventorySystem) {
      window.gameHUD.inventorySystem.addItem({ ...chestCfg.item, count: 1 });
    }

    this.markChestOpenedVisual(chestCfg.id);
    const chestObj = this.chestMeshes.get(chestCfg.id);
    if (chestObj) chestObj.scale.multiplyScalar(1.05);

    const pos = new THREE.Vector3(chestCfg.x, window.WorldMapConfig ? window.WorldMapConfig.getHeightAt(chestCfg.x, chestCfg.z) + 1.0 : 1.0, chestCfg.z);
    if (this.damageSystem) {
      this.damageSystem.spawnHitSparks(pos, 0xfbbf24);
    }
    if (window.soundFX) window.soundFX.playLevelUp();

    if (window.gameHUD) {
      const bonusTxt = chestCfg.item ? ` • +1 ${chestCfg.item.name}` : '';
      window.gameHUD.triggerZoneBanner(`🧰 ${chestCfg.name.toUpperCase()}`, `+${chestCfg.gold} Gold • +${chestCfg.potions} Potions${bonusTxt}`);
      window.gameHUD.updateStatusUI && window.gameHUD.updateStatusUI();
    }
    if (window.saveSystem && window.saveSystem.saveGame) {
      window.saveSystem.saveGame(true);
    }
    return true;
  }

  setSkillSystem(skillSystem) {
    this.skillSystem = skillSystem;
  }

  upgradeWeapon(targetTier) {
    if (targetTier === 2) {
      const slimeGels = (this.inventory['Azure Slime Gel'] || 0) + (this.inventory['Emerald Slime Gel'] || 0);
      const shards = (this.inventory['Tribal Cleaver Shard'] || 0) + (this.inventory['Mana Horn Fragment'] || 0);
      if (this.gold < 40 || (slimeGels < 2 && shards < 2)) {
        return { success: false, reason: 'Requires 40 Gold and 2 Slime Gels (or 2 Beast/Goblin Shards)!' };
      }

      this.gold -= 40;
      if (slimeGels >= 2) {
        let need = 2;
        for (let k of ['Azure Slime Gel', 'Emerald Slime Gel']) {
          if (this.inventory[k] && need > 0) {
            const take = Math.min(this.inventory[k], need);
            this.inventory[k] -= take;
            need -= take;
          }
        }
      } else {
        let need = 2;
        for (let k of ['Tribal Cleaver Shard', 'Mana Horn Fragment']) {
          if (this.inventory[k] && need > 0) {
            const take = Math.min(this.inventory[k], need);
            this.inventory[k] -= take;
            need -= take;
          }
        }
      }

      this.weaponTier = 2;
      this.attackPower += 12;
      if (window.soundFX) window.soundFX.playForgeHammer();
      this.attachWeaponAura(0x38bdf8); // Cyan enchanted glow
      return { success: true, tier: 2, title: 'Tier 2: Enchanted Weapon (+12 ATK)' };
    } else if (targetTier === 3) {
      const crowns = this.inventory['Crown of the Slime King'] || 0;
      const warhorns = this.inventory['Warchief Warhorn'] || 0;
      const golemCore = this.inventory['Core of the Crystal Golem'] || 0;
      if (this.gold < 100 || (crowns < 1 && warhorns < 1 && golemCore < 1)) {
        return { success: false, reason: 'Requires 100 Gold and 1 Boss Trophy (King Crown / Warhorn / Golem Core)!' };
      }

      this.gold -= 100;
      if (crowns >= 1) this.inventory['Crown of the Slime King']--;
      else if (warhorns >= 1) this.inventory['Warchief Warhorn']--;
      else this.inventory['Core of the Crystal Golem']--;

      this.weaponTier = 3;
      this.attackPower += 16;
      if (window.soundFX) {
        window.soundFX.playForgeHammer();
        window.soundFX.playLevelUp();
      }
      this.attachWeaponAura(0xf59e0b); // Legendary radiant gold glow
      return { success: true, tier: 3, title: 'Tier 3: Royal Legendary Weapon (+28 Total ATK)' };
    }
    return { success: false, reason: 'No upgrade available.' };
  }

  craftElixir(recipeId) {
    const invSys = window.gameHUD ? window.gameHUD.inventorySystem : null;
    if (!invSys) return { success: false, reason: 'Inventory not ready.' };

    if (recipeId === 'elixir_vitality') {
      const gels = (this.inventory['Azure Slime Gel'] || 0) + (this.inventory['Emerald Slime Gel'] || 0);
      if (this.gold < 15 || gels < 2) return { success: false, reason: 'Needs 15G + 2 Slime Gels!' };
      this.gold -= 15;
      let need = 2;
      for (const k of ['Azure Slime Gel', 'Emerald Slime Gel']) {
        if (this.inventory[k] && need > 0) {
          const take = Math.min(this.inventory[k], need);
          this.inventory[k] -= take;
          need -= take;
        }
      }
      invSys.addItem({
        id: 'elixir_vitality', name: 'Vitality Mana Elixir', type: 'food', icon: '⚗️', rarity: 'rare',
        healHp: 130, healMp: 45, desc: 'Alchemist brew (+130 HP & +45 MP).'
      });
      if (window.soundFX) window.soundFX.playLoot();
      return { success: true, title: 'Vitality Mana Elixir crafted!' };
    }

    if (recipeId === 'elixir_crystal') {
      const horns = this.inventory['Mana Horn Fragment'] || 0;
      const silk = this.inventory['Crystal Silk'] || 0;
      if (this.gold < 25 || (horns + silk) < 2) return { success: false, reason: 'Needs 25G + 2 Monster Materials (Horn/Silk)!' };
      this.gold -= 25;
      let need = 2;
      for (const k of ['Mana Horn Fragment', 'Crystal Silk']) {
        if (this.inventory[k] && need > 0) {
          const take = Math.min(this.inventory[k], need);
          this.inventory[k] -= take;
          need -= take;
        }
      }
      invSys.addItem({
        id: 'elixir_crystal', name: 'Arcane Sovereign Tonic', type: 'food', icon: '🔮', rarity: 'epic',
        healHp: 160, healMp: 90, desc: 'Masterwork dungeon elixir (+160 HP & +90 MP).'
      });
      if (window.soundFX) window.soundFX.playLevelUp();
      return { success: true, title: 'Arcane Sovereign Tonic crafted!' };
    }
    return { success: false, reason: 'Unknown recipe.' };
  }

  attachWeaponAura(colorHex) {
    const group = this.playerController && this.playerController.characterLoader ? this.playerController.characterLoader.characterGroup : null;
    if (this.weaponAura && group) {
      group.remove(this.weaponAura);
    }
    const auraRig = new THREE.Group();
    auraRig.position.set(0.45, 1.15, 0.35);

    const auraLight = new THREE.PointLight(colorHex, 1.6, 5.5);
    auraRig.add(auraLight);

    // Visible floating rune crystal & halo orbit representing enchanted Weapon Tier!
    const gemMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 1.6, roughness: 0.1 });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gemMat);
    auraRig.add(crystal);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.02, 6, 16),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    halo.rotation.x = Math.PI / 2;
    auraRig.add(halo);

    if (group) group.add(auraRig);
    this.weaponAura = auraRig;
  }

  hookPlayerAttack() {
    // Intercept attack calls from PlayerController
    const origAttack = this.playerController.attack.bind(this.playerController);
    this.playerController.attack = () => {
      if (this.attackCooldown > 0) return;
      origAttack();
      this.performAttack();
    };
  }

  performAttack() {
    this.attackCooldown = 0.45; // 0.45s attack rate
    const pPos = this.playerController.position;
    const pRotY = this.playerController.rotationY;

    // Broadcast attack to multiplayer peers!
    if (window.multiplayerSystem && window.multiplayerSystem.isConnected) {
      window.multiplayerSystem.sendPlayerAction('attack', { race: this.race });
    }

    // Forward direction player is facing
    const forward = new THREE.Vector3(Math.sin(pRotY), 0, Math.cos(pRotY)).normalize();

    if (this.race === 'elf') {
      // Elf Mage fires Mana Bolt Projectile
      this.spawnMagicProjectile(pPos, forward);
      if (window.soundFX) window.soundFX.playAttack('spell');
    } else {
      // Melee Slash Arc Visual Effect
      this.spawnSlashArc(pPos, forward);
      if (window.soundFX) window.soundFX.playAttack('slash');

      // Check melee hit cone (Distance <= 3.2m, within 70 deg cone)
      this.checkMeleeHits(pPos, forward);
    }
  }

  spawnSlashArc(pPos, forward) {
    const arcGeo = new THREE.RingGeometry(1.2, 2.5, 16, 1, 0, Math.PI * 0.7);
    arcGeo.rotateX(-Math.PI / 2);

    let colorHex = 0x38bdf8; // Cyan default
    if (this.race === 'dwarf') colorHex = 0xef4444; // Fiery Red Whirl
    if (this.race === 'beastman') colorHex = 0xa855f7; // Purple Claw

    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });

    const arcMesh = new THREE.Mesh(arcGeo, mat);
    arcMesh.position.set(pPos.x + forward.x * 0.9, pPos.y + 0.9, pPos.z + forward.z * 0.9);
    arcMesh.rotation.y = this.playerController.rotationY - Math.PI * 0.35;
    this.scene.add(arcMesh);

    this.slashEffects.push({
      mesh: arcMesh,
      mat: mat,
      age: 0,
      lifetime: 0.22
    });
  }

  spawnMagicProjectile(pPos, forward) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 10), this.magicOrbMat);
    orb.position.set(pPos.x + forward.x * 0.8, pPos.y + 1.2, pPos.z + forward.z * 0.8);
    this.scene.add(orb);

    const light = new THREE.PointLight(0x38bdf8, 1.2, 5);
    orb.add(light);

    this.projectiles.push({
      mesh: orb,
      dir: forward.clone(),
      speed: 18.0,
      distanceTraveled: 0,
      maxDistance: 16.0
    });
  }

  checkMeleeHits(pPos, forward) {
    const range = this.race === 'dwarf' ? 3.4 : 2.8;

    this.monsters.forEach(m => {
      if (m.isDead) return;
      const toMonster = m.position.clone().sub(pPos);
      toMonster.y = 0;
      const dist = toMonster.length();

      if (dist <= range) {
        toMonster.normalize();
        const dot = forward.dot(toMonster);
        // Angle <= 75 degrees (dot > 0.25)
        if (dot > 0.25 || this.race === 'dwarf') { // Dwarf hits in full spin!
          this.applyHitToMonster(m);
        }
      }
    });

    this.hitExtrasInArea(pPos.clone().addScaledVector(forward, range * 0.45), range, this.getTotalAtk(), false);
  }

  hitExtrasInArea(pos, radius, baseDmg, isSkill = false) {
    // 1. Practice Training Dummies in Town Yard
    if (this.trainingDummies) {
      this.trainingDummies.forEach(d => {
        if (d.position.distanceTo(pos) <= radius + 0.6) {
          const isCrit = Math.random() < 0.22;
          const dmg = Math.round(baseDmg * (isCrit ? 1.75 : 1.0));
          d.wobble = 0.45;
          this.comboCount = (this.comboCount || 0) + 1;
          this.comboTimer = 2.6;
          if (this.damageSystem) {
            this.damageSystem.spawnNumber(d.position.clone().add(new THREE.Vector3(0, 1.8, 0)), dmg, isCrit ? 'crit' : 'normal');
            this.damageSystem.spawnHitSparks(d.position.clone().add(new THREE.Vector3(0, 1.2, 0)), isCrit ? 0xfbbf24 : 0x38bdf8);
          }
          if (window.soundFX) window.soundFX.playHit(isCrit);
        }
      });
    }

    // 2. Active Siege Raiders at South Gate
    if (this.siegeRaiders && this.siegeRaiders.size > 0) {
      this.siegeRaiders.forEach(r => {
        if (!r.isDead && r.position.distanceTo(pos) <= radius + 0.8) {
          const isCrit = Math.random() < 0.2;
          const dmg = Math.round(baseDmg * (isCrit ? 1.8 : 1.0));
          if (isCrit) this.triggerScreenShake(0.16, 0.14);
          this.comboCount = (this.comboCount || 0) + 1;
          this.comboTimer = 2.6;
          if (this.damageSystem) {
            this.damageSystem.spawnNumber(r.position.clone().add(new THREE.Vector3(0, 1.3, 0)), dmg, isCrit ? 'crit' : 'normal');
            this.damageSystem.spawnHitSparks(r.position, 0xef4444);
          }
          if (window.soundFX) window.soundFX.playHit(isCrit);
          if (window.multiplayerSystem && window.multiplayerSystem.sendSiegeDamage) {
            window.multiplayerSystem.sendSiegeDamage(r.id, dmg, isCrit);
          }
        }
      });
    }
  }

  applyHitToMonster(monster) {
    // 18% Critical Hit Chance
    const isCrit = Math.random() < 0.18;
    const totalAtk = this.getTotalAtk();
    const baseDmg = totalAtk + (Math.random() * 8 - 4);
    const finalDmg = isCrit ? baseDmg * 1.8 : baseDmg;

    this.comboCount = (this.comboCount || 0) + 1;
    this.comboTimer = 2.6;
    if (isCrit) this.triggerScreenShake(0.18, 0.16);

    monster.takeDamage(finalDmg, isCrit, this.playerController.position);
  }

  // Handle Monster attacking player with Dodge i-frame & defense reduction
  damagePlayer(amount, monsterPos) {
    if (this.playerController && this.playerController.isDodgeInvuln) {
      if (this.damageSystem) {
        this.damageSystem.spawnNumber(this.playerController.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 'DODGE!', 'heal');
      }
      return;
    }

    const def = this.defensePower || 5;
    const reduction = 100 / (100 + def);
    const effectiveDmg = Math.max(1, Math.round(amount * reduction));

    this.hp = Math.max(0, this.hp - effectiveDmg);
    this.damageSystem.spawnNumber(this.playerController.position.clone().add(new THREE.Vector3(0, 1.4, 0)), effectiveDmg, 'player-hurt');
    this.triggerScreenShake(0.24, 0.22);

    if (window.soundFX) window.soundFX.playPlayerHurt();

    // Trigger Screen Red Flash Vignette on HUD
    if (this.onPlayerDamageEffect) {
      this.onPlayerDamageEffect();
    }

    if (this.hp <= 0) {
      this.respawnPlayer();
    }
  }

  spawnBossTelegraph(msg) {
    const gy = window.WorldMapConfig ? window.WorldMapConfig.getHeightAt(msg.x, msg.z) : (msg.y || 0.06);
    const outerR = msg.radius || 8.0;
    const color = msg.kind === 'golem' ? (msg.isEnraged ? 0xef4444 : 0xa855f7) : 0xef4444;

    const ringGeo = new THREE.RingGeometry(outerR - 0.35, outerR, 36);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    const outerMesh = new THREE.Mesh(ringGeo, ringMat);
    outerMesh.position.set(msg.x, gy + 0.14, msg.z);
    this.scene.add(outerMesh);

    const fillGeo = new THREE.CircleGeometry(outerR, 36);
    fillGeo.rotateX(-Math.PI / 2);
    const fillMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.26 });
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.position.set(msg.x, gy + 0.13, msg.z);
    fillMesh.scale.set(0.05, 1, 0.05);
    this.scene.add(fillMesh);

    this.telegraphs.push({
      outerMesh, ringMat, fillMesh, fillMat,
      center: new THREE.Vector3(msg.x, gy, msg.z),
      radius: outerR,
      damage: msg.damage || 30,
      age: 0,
      duration: (msg.delayMs || 1150) / 1000
    });
  }

  handleSiegeEvent(msg) {
    if (msg.type === 'siege_started' && Array.isArray(msg.raiders)) {
      this.siegeRaiders.forEach(r => { if (r.group && r.group.parent) r.group.parent.remove(r.group); });
      this.siegeRaiders.clear();
      msg.raiders.forEach(rd => {
        const raider = new GoblinScoutMonster(this.scene, this.damageSystem, {
          id: rd.id, name: rd.name, level: 5, maxHp: rd.maxHp, attackPower: rd.attackPower,
          spawnPos: new THREE.Vector3(rd.x, rd.y || 0.06, rd.z)
        });
        // Remove duplicate auto scene-add? Constructor already added to scene; keep tracking cleanly
        raider.id = rd.id;
        raider.attackCooldown = 1.5;
        this.siegeRaiders.set(rd.id, raider);
      });
      if (window.gameHUD) {
        window.gameHUD.triggerZoneBanner('📯 SOUTH GATE SIEGE!', 'Goblin Raiders are charging! Fight alongside Captain Alden!');
      }
      if (window.soundFX) window.soundFX.playWarcry();
    } else if (msg.type === 'siege_state' && Array.isArray(msg.raiders)) {
      msg.raiders.forEach(rd => {
        const r = this.siegeRaiders.get(rd.id);
        if (r && !r.isDead) {
          r.targetServerPos = new THREE.Vector3(rd.x, rd.y, rd.z);
          r.targetServerRotY = rd.rotY;
          r.hp = rd.hp;
          r.updateHealthBar();
        }
      });
    } else if (msg.type === 'siege_damaged') {
      const r = this.siegeRaiders.get(msg.raiderId);
      if (r) {
        r.hp = msg.hp;
        r.updateHealthBar();
        if (msg.isKilled && !r.isDead) {
          r.isDead = true;
          r.group.visible = false;
          this.damageSystem.spawnHitSparks(r.position, 0x38bdf8);
        }
      }
    } else if (msg.type === 'siege_complete') {
      this.siegeRaiders.forEach(r => { if (r.group && r.group.parent) r.group.parent.remove(r.group); });
      this.siegeRaiders.clear();
      const myId = window.multiplayerSystem ? window.multiplayerSystem.myId : null;
      const pPos = this.playerController ? this.playerController.position : null;
      const participated = (Array.isArray(msg.participants) && myId && msg.participants.includes(myId)) ||
                           (pPos && Math.hypot(pPos.x, pPos.z - 22) < 42);
      if (participated) {
        this.gold += msg.goldReward || 120;
        this.addExp(msg.expReward || 180);
      }
      if (window.gameHUD) {
        window.gameHUD.triggerLevelUpBanner('🏆 SOUTH GATE DEFENDED!', 'Goblin Warband Repelled!', participated ? '+120 Gold • +180 EXP Awarded!' : 'The Capital Plaza stands safe!');
      }
    }
  }

  respawnPlayer() {
    this.hp = this.maxHp;
    this.playerController.position.set(0, 0.05, 7.5); // Respawn at Fountain
    this.playerController.velocity.set(0, 0, 0);

    if (this.onPlayerRespawn) {
      this.onPlayerRespawn();
    }
  }

  handleMonsterDeath(monster) {
    // Award EXP & Gold
    this.addExp(monster.expReward);
    this.gold += monster.goldReward;

    // Track kill in Quest System
    if (this.questSystem) {
      this.questSystem.onMonsterKilled(monster);
    }

    // Spawn 3D Dropped Loot Item
    this.spawnLootDrop(monster.position, monster.lootItem, monster.goldReward);
  }

  spawnLootDrop(pos, item, goldAmt) {
    const dropGroup = new THREE.Group();
    dropGroup.position.copy(pos);
    dropGroup.position.y = 0.4;

    // Glowing Diamond/Cube Loot Core
    const itemMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.8,
      roughness: 0.1,
      metalness: 0.9
    });
    const cube = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), itemMat);
    dropGroup.add(cube);

    // Upward Light Beam / Beacon
    const beamGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 1.1;
    dropGroup.add(beam);

    this.scene.add(dropGroup);

    this.lootDrops.push({
      group: dropGroup,
      item: item,
      gold: goldAmt,
      rotSpeed: 2.2,
      time: 0
    });
  }

  addExp(amount) {
    this.exp += amount;
    while (this.exp >= this.expNext) {
      this.levelUp();
    }
  }

  levelUp() {
    this.level += 1;
    this.exp -= this.expNext;
    this.expNext = Math.round(this.expNext * 1.6);

    // Stat boost & Full Heal
    this.maxHp += 25;
    this.hp = this.maxHp;
    this.maxMp += 10;
    this.mp = this.maxMp;
    this.attackPower += 6;

    if (window.soundFX) window.soundFX.playLevelUp();
    if (window.multiplayerSystem && window.multiplayerSystem.isConnected) {
      window.multiplayerSystem.sendPlayerAction('level_up', { level: this.level });
    }

    // Spawn 3D Ascending Pillar of Light around Player
    this.spawnLevelUpLightPillar();

    // Trigger HUD Level Up Banner
    if (this.onLevelUp) {
      this.onLevelUp(this.level);
    }
  }

  spawnLevelUpLightPillar() {
    const pPos = this.playerController.position;
    const pillarGeo = new THREE.CylinderGeometry(1.4, 1.4, 8, 16, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending
    });

    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(pPos.x, pPos.y + 4, pPos.z);
    this.scene.add(pillar);

    this.levelUpEffects.push({
      mesh: pillar,
      mat: pillarMat,
      age: 0,
      lifetime: 1.4
    });
  }

  update(delta) {
    if (this.attackCooldown > 0) {
      this.attackCooldown -= delta;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= delta;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    if (this.weaponAura) {
      this.weaponAura.rotation.y += delta * 2.6;
    }
    if (this.cameraShakeTime > 0 && this.playerController) {
      this.cameraShakeTime -= delta;
      this.playerController.shakeAmplitude = this.cameraShakeTime > 0 ? this.cameraShakeIntensity : 0;
    } else if (this.playerController) {
      this.playerController.shakeAmplitude = 0;
    }
    if (this.skillSystem) {
      this.skillSystem.update(delta);
    }

    const pPos = this.playerController.position;

    // 1. Update Monsters (with ground detection)
    const getGround = (x, z) => (this.playerController ? this.playerController.getGroundHeight(x, z) : 0.05);
    this.monsters.forEach(m => {
      m.update(delta, pPos, this.camera, (dmg, monsterPos) => {
        this.damagePlayer(dmg, monsterPos);
      }, getGround);
    });

    // Fallback peer sync ONLY if server simulation isn't running
    if (!this.monsterSyncTimer) this.monsterSyncTimer = 0;
    this.monsterSyncTimer += delta;
    if (this.monsterSyncTimer >= 0.08) {
      this.monsterSyncTimer = 0;
      if (window.multiplayerSystem && window.multiplayerSystem.isConnected && !window.multiplayerSystem.serverSimActive) {
        const aggroed = [];
        this.monsters.forEach(m => {
          if (!m.isDead && (m.state === 'AGGRO' || m.state === 'ATTACK') && !m.isControlledRemotely) {
            aggroed.push({
              id: m.id,
              x: Number(m.position.x.toFixed(2)),
              y: Number(m.position.y.toFixed(2)),
              z: Number(m.position.z.toFixed(2)),
              rotY: Number(m.group.rotation.y.toFixed(2)),
              state: m.state
            });
          }
        });
        if (aggroed.length > 0) {
          window.multiplayerSystem.sendMonsterSync(aggroed);
        }
      }
    }

    // 1B. Update Boss Red-Zone Telegraphs
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.age += delta;
      const pct = Math.min(1, t.age / t.duration);
      t.fillMesh.scale.set(pct, 1, pct);
      t.ringMat.opacity = 0.7 + Math.sin(t.age * 16) * 0.25;
      if (t.age >= t.duration) {
        this.scene.remove(t.outerMesh);
        this.scene.remove(t.fillMesh);
        t.outerMesh.geometry.dispose();
        t.fillMesh.geometry.dispose();
        t.ringMat.dispose();
        t.fillMat.dispose();
        this.telegraphs.splice(i, 1);

        if (window.soundFX) window.soundFX.playGolemSlam();
        this.triggerScreenShake(0.32, 0.30);
        if (this.damageSystem) this.damageSystem.spawnHitSparks(t.center, 0xef4444);

        const dist = Math.hypot(pPos.x - t.center.x, pPos.z - t.center.z);
        const pgY = getGround(pPos.x, pPos.z);
        const jumping = pPos.y > pgY + 0.65;
        if (dist <= t.radius && !jumping) {
          this.damagePlayer(t.damage, t.center);
        }
      }
    }

    // 1C. Update Practice Training Dummies
    if (this.trainingDummies) {
      this.trainingDummies.forEach(d => {
        if (d.wobble > 0) {
          d.wobble = Math.max(0, d.wobble - delta * 1.4);
          d.group.rotation.z = Math.sin(Date.now() * 0.032) * d.wobble;
        } else {
          d.group.rotation.z = 0;
        }
      });
    }

    // 1D. Update Synchronized Siege Raiders
    if (this.siegeRaiders && this.siegeRaiders.size > 0) {
      this.siegeRaiders.forEach(r => {
        if (r.isDead) return;
        r.updateOverheadUI(this.camera);
        if (r.targetServerPos) {
          const prevX = r.position.x, prevZ = r.position.z;
          r.position.x = THREE.MathUtils.lerp(r.position.x, r.targetServerPos.x, Math.min(1, 10 * delta));
          r.position.z = THREE.MathUtils.lerp(r.position.z, r.targetServerPos.z, Math.min(1, 10 * delta));
          r.position.y = getGround(r.position.x, r.position.z);
          r.group.position.copy(r.position);
          if (r.targetServerRotY !== undefined) r.group.rotation.y = r.targetServerRotY;
          const moving = Math.hypot(r.position.x - prevX, r.position.z - prevZ) > 0.005;
          r.runPhase += delta * 10;
          r.meshGroup.position.y = moving ? Math.abs(Math.sin(r.runPhase)) * 0.12 : 0;
        }
        const safe = window.WorldMapConfig && window.WorldMapConfig.isSafeZone ? window.WorldMapConfig.isSafeZone(pPos.x, pPos.z) : false;
        if (!safe && r.position.distanceTo(pPos) <= 1.8) {
          r.attackCooldown -= delta;
          if (r.attackCooldown <= 0) {
            r.attackCooldown = 1.6;
            this.damagePlayer(r.attackPower, r.position);
          }
        }
      });
    }

    // 2. Update Magic Projectiles (Elf Mage)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      const moveDist = proj.speed * delta;
      proj.mesh.position.addScaledVector(proj.dir, moveDist);
      proj.distanceTraveled += moveDist;

      // Check collision with monsters, dummies & siege raiders
      let hasHit = false;
      for (let m of this.monsters) {
        if (!m.isDead && m.position.distanceTo(proj.mesh.position) < 1.4) {
          this.applyHitToMonster(m);
          hasHit = true;
          break;
        }
      }
      if (!hasHit) {
        const beforeCombo = this.comboCount;
        this.hitExtrasInArea(proj.mesh.position, 1.4, this.getTotalAtk(), false);
        if (this.comboCount > beforeCombo) hasHit = true;
      }

      if (hasHit || proj.distanceTraveled >= proj.maxDistance) {
        this.damageSystem.spawnHitSparks(proj.mesh.position, 0x38bdf8);
        this.scene.remove(proj.mesh);
        proj.mesh.geometry.dispose();
        this.projectiles.splice(i, 1);
      }
    }

    // 3. Update Melee Slash Effects
    for (let i = this.slashEffects.length - 1; i >= 0; i--) {
      const s = this.slashEffects[i];
      s.age += delta;
      s.mesh.scale.multiplyScalar(1.0 + delta * 2.5);
      s.mat.opacity = Math.max(0, 1.0 - s.age / s.lifetime);

      if (s.age >= s.lifetime) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mat.dispose();
        this.slashEffects.splice(i, 1);
      }
    }

    // 4. Update Level Up Light Pillar
    for (let i = this.levelUpEffects.length - 1; i >= 0; i--) {
      const lu = this.levelUpEffects[i];
      lu.age += delta;
      lu.mesh.rotation.y += delta * 3.0;
      lu.mesh.scale.x = 1.0 + Math.sin(lu.age * 3) * 0.2;
      lu.mesh.scale.z = lu.mesh.scale.x;
      lu.mat.opacity = Math.max(0, 1.0 - lu.age / lu.lifetime);

      if (lu.age >= lu.lifetime) {
        this.scene.remove(lu.mesh);
        lu.mesh.geometry.dispose();
        lu.mat.dispose();
        this.levelUpEffects.splice(i, 1);
      }
    }

    // 5. Update Loot Drops & Pickup Check
    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i];
      drop.time += delta;
      drop.group.rotation.y += drop.rotSpeed * delta;
      const dropGroundY = getGround(drop.group.position.x, drop.group.position.z);
      drop.group.position.y = dropGroundY + 0.45 + Math.sin(drop.time * 3) * 0.12;

      // Vacuum pickup if player is within 2.2m
      const dist = drop.group.position.distanceTo(pPos);
      if (dist < 2.2) {
        // Collect!
        if (window.soundFX) window.soundFX.playLoot();

        const itemName = drop.item.name;
        this.inventory[itemName] = (this.inventory[itemName] || 0) + 1;

        if (this.onLootCollected) {
          this.onLootCollected(drop.item, drop.gold);
        }

        this.scene.remove(drop.group);
        this.lootDrops.splice(i, 1);
      }
    }
  }
}

window.CombatSystem = CombatSystem;
