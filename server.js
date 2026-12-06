const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');
const WorldMapConfig = require('./src/world/WorldMapConfig.js');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = __dirname;
const DB_PATH = path.join(__dirname, 'players_db.json');

// 1. Persistent Local JSON Database for Player Saves & Inventories
function loadDB() {
  try {
    if (fs.existsSync(DB_PATH)) {
      return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    }
  } catch (e) {
    console.warn('Could not read player database, initializing fresh DB:', e.message);
  }
  return {};
}

function saveDB(db) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  } catch (e) {
    console.error('Failed to write player database:', e);
  }
}

let playerDB = loadDB();

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json'
};

const server = http.createServer((req, res) => {
  // Normalize URL and remove query strings
  const safeUrl = req.url.split('?')[0];

  // Health Check Endpoint (useful for Render wakeups & connection checks)
  if (safeUrl === '/health' || safeUrl === '/api/status') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify({
      ok: true,
      playersOnline: activePlayers.size,
      uptime: Math.round(process.uptime())
    }));
    return;
  }

  // API Endpoint: Check Hero Name Uniqueness in Real-Time
  if (safeUrl === '/api/check-name') {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const nameToCheck = (parsedUrl.searchParams.get('name') || '').trim().toLowerCase();
    let isTaken = false;
    for (const [activeWs, p] of activePlayers.entries()) {
      if (activeWs.readyState === WebSocket.OPEN && p.name && p.name.toLowerCase() === nameToCheck) {
        isTaken = true;
        break;
      }
    }
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify({ available: !isTaken, name: nameToCheck }));
    return;
  }

  let filePath = path.join(PUBLIC_DIR, safeUrl === '/' ? 'index.html' : safeUrl);

  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
      } else {
        res.writeHead(500);
        res.end('500 Server Error: ' + err.code);
      }
    } else {
      const headers = {
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*'
      };
      if (ext === '.html') {
        headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
      }
      res.writeHead(200, headers);
      res.end(content);
    }
  });
});

// 2. High-Performance WebSocket Multiplayer Engine
const wss = new WebSocketServer({ server });
let nextId = 1001;
const activePlayers = new Map(); // ws -> playerData

// 3. Shared Authoritative Monster, Boss, World Time & Siege State (Synced from WorldMapConfig!)
const globalMonsters = {};
const monsterSim = {};
(WorldMapConfig.MONSTER_SPAWNS || []).forEach((spawn, idx) => {
  const groundY = WorldMapConfig.getHeightAt ? WorldMapConfig.getHeightAt(spawn.x, spawn.z) : 0.05;
  const isGolem = spawn.kind === 'golem';
  const isKing = spawn.kind === 'king_slime';
  const isWarchief = spawn.kind === 'goblin_warchief';
  const isGoblin = spawn.kind === 'goblin' || isWarchief;
  const isSpider = spawn.kind === 'spider';
  const isRabbit = spawn.kind === 'rabbit';
  const isEmerald = spawn.kind === 'slime_emerald';

  globalMonsters[spawn.id] = {
    maxHp: spawn.maxHp,
    hp: spawn.maxHp,
    isDead: false,
    isBoss: !!spawn.isBoss
  };

  monsterSim[spawn.id] = {
    id: spawn.id,
    kind: spawn.kind,
    name: spawn.name,
    level: spawn.level,
    spawnX: spawn.x,
    spawnZ: spawn.z,
    x: spawn.x,
    y: groundY,
    z: spawn.z,
    rotY: 0,
    speed: isGolem ? 3.6 : (isRabbit ? 4.8 : (isGoblin || isSpider ? 4.0 : (isKing ? 3.2 : (isEmerald ? 3.4 : 2.8)))),
    aggroRadius: isGolem ? 24.0 : (isKing ? 16.0 : (isWarchief ? 15.0 : 10.0)),
    leashRadius: isGolem ? 32.0 : 48.0,
    attackPower: spawn.attackPower || 10,
    isBoss: !!spawn.isBoss,
    inDungeon: spawn.z >= 172,
    state: 'IDLE',
    stateTimer: (idx % 5) * 0.6 + 0.8,
    wanderX: spawn.x,
    wanderZ: spawn.z,
    slamCooldown: isGolem ? 4.0 : 7.0,
    isEnraged: false,
    attackers: {},
    respawnTimer: 0
  };
});

// Shared Server World Time & Weather (synced across all clients)
const worldTimeState = {
  timeOfDay: 10.0,
  timeSpeed: 0.08,
  weather: 'CLEAR',
  weatherTimer: 180
};

// Co-Op South Gate Siege Event State
const siegeState = {
  active: false,
  wave: 1,
  startedBy: '',
  raiders: {},
  participants: {}
};

function pushOutsideSafeZone(sim) {
  if (!WorldMapConfig.isSafeZone || !WorldMapConfig.isSafeZone(sim.x, sim.z)) return;
  // Push smoothly along nearest edge of plaza safezone (minX: -24, maxX: 24, minZ: -26, maxZ: 15)
  const dSouth = Math.abs(15.2 - sim.z);
  const dWest = Math.abs(sim.x - (-24.2));
  const dEast = Math.abs(24.2 - sim.x);
  if (dSouth <= dWest && dSouth <= dEast) {
    sim.z = 15.3;
  } else if (dWest <= dEast) {
    sim.x = -24.3;
  } else {
    sim.x = 24.3;
  }
}

function clampMonsterDomain(sim) {
  if (sim.kind === 'golem') {
    sim.z = Math.max(246.0, Math.min(286.0, sim.z));
    sim.x = Math.max(-18.0, Math.min(18.0, sim.x));
  } else if (sim.inDungeon) {
    sim.z = Math.max(205.5, Math.min(246.5, sim.z));
    sim.x = Math.max(-24.5, Math.min(24.5, sim.x));
  } else {
    sim.x = Math.max(-164, Math.min(164, sim.x));
    sim.z = Math.max(-24, Math.min(168, sim.z));
    pushOutsideSafeZone(sim);
  }
}

function startSouthGateSiege(starterName = 'Captain Alden') {
  if (siegeState.active) return false;
  siegeState.active = true;
  siegeState.startedBy = starterName;
  siegeState.participants = {};
  siegeState.raiders = {};

  const spots = [
    { id: 'siege_raider_0', name: '⚔️ Siege Vanguard', x: -7, z: 42, maxHp: 145, atk: 18 },
    { id: 'siege_raider_1', name: '⚔️ Siege Vanguard', x: 7, z: 42, maxHp: 145, atk: 18 },
    { id: 'siege_raider_2', name: '🪓 Siege Berserker', x: -3, z: 48, maxHp: 190, atk: 22 },
    { id: 'siege_raider_3', name: '👑 Siege Commander', x: 3, z: 50, maxHp: 280, atk: 25 }
  ];

  spots.forEach(s => {
    siegeState.raiders[s.id] = {
      id: s.id,
      name: s.name,
      x: s.x,
      z: s.z,
      y: WorldMapConfig.getHeightAt ? WorldMapConfig.getHeightAt(s.x, s.z) : 0.06,
      rotY: Math.PI,
      hp: s.maxHp,
      maxHp: s.maxHp,
      attackPower: s.atk,
      speed: 3.4,
      isDead: false,
      state: 'AGGRO'
    };
  });

  broadcast({
    type: 'siege_started',
    startedBy: starterName,
    raiders: Object.values(siegeState.raiders)
  });
  broadcast({
    type: 'chat',
    sender: 'SYSTEM',
    classId: 'system',
    text: `📯 [SOUTH GATE SIEGE] ${starterName} sounded the alarm! A Goblin Warband is charging the Capital Gate!`,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  });
  return true;
}

// 10 Hz Authoritative Simulation Tick (Exact Monster & Weather Sync across All Clients!)
let simTickCount = 0;
const simInterval = setInterval(() => {
  const dt = 0.1;
  simTickCount++;

  // Advance synchronized world time & weather
  worldTimeState.timeOfDay = (worldTimeState.timeOfDay + dt * worldTimeState.timeSpeed) % 24.0;
  worldTimeState.weatherTimer -= dt;
  if (worldTimeState.weatherTimer <= 0) {
    worldTimeState.weather = worldTimeState.weather === 'CLEAR' ? 'RAIN' : 'CLEAR';
    worldTimeState.weatherTimer = worldTimeState.weather === 'RAIN' ? 45 : 165;
    broadcast({
      type: 'world_time',
      timeOfDay: Number(worldTimeState.timeOfDay.toFixed(3)),
      weather: worldTimeState.weather
    });
  } else if (simTickCount % 50 === 0 && activePlayers.size > 0) {
    broadcast({
      type: 'world_time',
      timeOfDay: Number(worldTimeState.timeOfDay.toFixed(3)),
      weather: worldTimeState.weather
    });
  }

  if (activePlayers.size === 0) return;

  const playersList = [];
  activePlayers.forEach((p, clientWs) => {
    if (clientWs.readyState === WebSocket.OPEN) playersList.push(p);
  });
  if (playersList.length === 0) return;

  const deltaUpdates = [];
  const fullSync = (simTickCount % 20 === 0);

  for (const id of Object.keys(monsterSim)) {
    const sim = monsterSim[id];
    const gm = globalMonsters[id];
    if (!gm || gm.isDead) continue;

    // Nearest connected player
    let nearest = null;
    let minDist = Infinity;
    for (let i = 0; i < playersList.length; i++) {
      const p = playersList[i];
      const dx = p.x - sim.x;
      const dz = p.z - sim.z;
      const d = Math.hypot(dx, dz);
      if (d < minDist) {
        minDist = d;
        nearest = p;
      }
    }

    const distSpawn = Math.hypot(sim.x - sim.spawnX, sim.z - sim.spawnZ);
    const targetInSafeZone = nearest && WorldMapConfig.isSafeZone ? WorldMapConfig.isSafeZone(nearest.x, nearest.z) : false;
    const golemRestriction = (sim.kind === 'golem' && (!nearest || nearest.z < 242.0));

    if (distSpawn > sim.leashRadius || targetInSafeZone || golemRestriction) {
      if (sim.state === 'AGGRO') sim.state = 'RETURNING';
    } else if (nearest && minDist < sim.aggroRadius && sim.state !== 'RETURNING') {
      sim.state = 'AGGRO';
    }

    let moveTargetX = null;
    let moveTargetZ = null;
    let moveSpeed = sim.speed;
    let changed = false;

    if (sim.state === 'RETURNING') {
      moveTargetX = sim.spawnX;
      moveTargetZ = sim.spawnZ;
      moveSpeed = sim.speed * 1.15;
      if (distSpawn < 1.0) {
        sim.x = sim.spawnX;
        sim.z = sim.spawnZ;
        sim.state = 'IDLE';
        sim.stateTimer = 2.0;
        gm.hp = gm.maxHp;
        sim.isEnraged = false;
        sim.attackers = {};
        changed = true;
      }
    } else if (sim.state === 'AGGRO' && nearest) {
      moveTargetX = nearest.x;
      moveTargetZ = nearest.z;
      moveSpeed = sim.speed * (sim.isEnraged ? 1.45 : 1.25);

      // Authoritative Synchronized Boss Red-Zone Slam Telegraph!
      if (sim.isBoss) {
        if (sim.kind === 'golem' && !sim.isEnraged && (gm.hp / gm.maxHp) < 0.35) {
          sim.isEnraged = true;
          sim.speed = 5.2;
          sim.attackPower = 26;
        }
        sim.slamCooldown -= dt;
        const slamDist = sim.kind === 'golem' ? 12.0 : 9.5;
        if (sim.slamCooldown <= 0 && minDist <= slamDist) {
          sim.slamCooldown = sim.isEnraged ? 3.8 : (sim.kind === 'golem' ? 5.5 : 8.5);
          const radius = sim.kind === 'golem' ? 9.5 : (sim.kind === 'king_slime' ? 8.5 : 7.0);
          broadcast({
            type: 'boss_telegraph',
            monsterId: sim.id,
            kind: sim.kind,
            x: Number(sim.x.toFixed(2)),
            y: Number(sim.y.toFixed(2)),
            z: Number(sim.z.toFixed(2)),
            radius,
            delayMs: 1150,
            damage: Math.round(sim.attackPower * 1.45),
            isEnraged: !!sim.isEnraged
          });
        }
      }
    } else if (sim.state === 'WANDER') {
      moveTargetX = sim.wanderX;
      moveTargetZ = sim.wanderZ;
      moveSpeed = sim.speed * 0.55;
      if (Math.hypot(sim.wanderX - sim.x, sim.wanderZ - sim.z) < 0.8) {
        sim.state = 'IDLE';
        sim.stateTimer = 1.6 + Math.random() * 2.2;
        changed = true;
      }
    } else {
      sim.stateTimer -= dt;
      if (sim.stateTimer <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 2.0 + Math.random() * 4.5;
        sim.wanderX = sim.spawnX + Math.sin(ang) * rad;
        sim.wanderZ = sim.spawnZ + Math.cos(ang) * rad;
        if (!sim.inDungeon && Math.abs(sim.wanderZ - 93) < 6.0) {
          sim.wanderZ = sim.spawnZ;
        }
        sim.state = 'WANDER';
        changed = true;
      }
    }

    if (moveTargetX !== null && sim.state !== 'IDLE') {
      const dx = moveTargetX - sim.x;
      const dz = moveTargetZ - sim.z;
      const dist = Math.hypot(dx, dz);
      const stopDist = sim.state === 'AGGRO' ? (sim.isBoss ? 2.1 : 1.35) : 0.2;
      if (dist > stopDist) {
        const step = Math.min(dist - stopDist, moveSpeed * dt);
        sim.x += (dx / dist) * step;
        sim.z += (dz / dist) * step;
        sim.rotY = Math.atan2(dx, dz);
        clampMonsterDomain(sim);
        sim.y = WorldMapConfig.getHeightAt ? WorldMapConfig.getHeightAt(sim.x, sim.z) : 0.05;
        changed = true;
      }
    }

    if (changed || fullSync || sim.state === 'AGGRO') {
      deltaUpdates.push({
        id: sim.id,
        x: Number(sim.x.toFixed(2)),
        y: Number(sim.y.toFixed(2)),
        z: Number(sim.z.toFixed(2)),
        rotY: Number(sim.rotY.toFixed(2)),
        state: sim.state,
        hp: gm.hp
      });
    }
  }

  if (deltaUpdates.length > 0) {
    broadcast({
      type: 'monster_world_state',
      monsters: deltaUpdates
    });
  }

  // Tick Active Siege Raiders marching toward South Gate (0, 17)
  if (siegeState.active) {
    const aliveRaiders = [];
    Object.values(siegeState.raiders).forEach(r => {
      if (r.isDead) return;
      // Target nearest non-safe player within range or march towards South Gate (0, 17)
      let tx = 0, tz = 17.5;
      let nearestDist = 999;
      for (const p of playersList) {
        const inSafe = WorldMapConfig.isSafeZone ? WorldMapConfig.isSafeZone(p.x, p.z) : false;
        const d = Math.hypot(p.x - r.x, p.z - r.z);
        if (!inSafe && d < 18 && d < nearestDist) {
          nearestDist = d;
          tx = p.x;
          tz = p.z;
        }
      }
      const dx = tx - r.x;
      const dz = tz - r.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.6) {
        r.x += (dx / d) * r.speed * dt;
        r.z += (dz / d) * r.speed * dt;
        r.rotY = Math.atan2(dx, dz);
        r.z = Math.max(15.4, r.z);
        r.y = WorldMapConfig.getHeightAt ? WorldMapConfig.getHeightAt(r.x, r.z) : 0.06;
      }
      aliveRaiders.push({
        id: r.id,
        x: Number(r.x.toFixed(2)),
        y: Number(r.y.toFixed(2)),
        z: Number(r.z.toFixed(2)),
        rotY: Number(r.rotY.toFixed(2)),
        hp: r.hp,
        maxHp: r.maxHp
      });
    });

    if (aliveRaiders.length > 0) {
      broadcast({ type: 'siege_state', raiders: aliveRaiders });
    }
  }
}, 100);

function broadcast(msg, excludeWs = null, joinedOnly = true) {
  const str = typeof msg === 'string' ? msg : JSON.stringify(msg);
  wss.clients.forEach(client => {
    if (client === excludeWs || client.readyState !== WebSocket.OPEN) return;
    if (joinedOnly && !activePlayers.has(client)) return;
    try {
      client.send(str);
    } catch (e) {}
  });
}

// Heartbeat Ping-Pong to prune truly dead sockets without disconnecting backgrounded tabs
function heartbeat() {
  this.isAlive = true;
  this.lastActive = Date.now();
}

const pingInterval = setInterval(() => {
  const now = Date.now();
  wss.clients.forEach((ws) => {
    // Only evict if client hasn't sent any message, ping, or pong for over 95 seconds
    if (ws.lastActive && (now - ws.lastActive > 95000)) {
      const p = activePlayers.get(ws);
      if (p) {
        console.log(`[Ghost Prune] Disconnecting inactive connection for ${p.name} (${p.id})`);
        activePlayers.delete(ws);
        broadcast({
          type: 'player_left',
          id: p.id,
          playersOnline: activePlayers.size
        });
        broadcast({
          type: 'chat',
          sender: 'SYSTEM',
          classId: 'system',
          text: `🚪 ${p.name} disconnected.`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
      }
      try { ws.terminate(); } catch (e) {}
      return;
    }

    try {
      ws.ping();
    } catch (e) {
      try { ws.terminate(); } catch (err) {}
    }
  });
}, 25000); // Check every 25 seconds

wss.on('close', () => {
  clearInterval(pingInterval);
  clearInterval(simInterval);
});

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.lastActive = Date.now();
  ws.on('pong', heartbeat);
  ws.on('error', (err) => {
    console.warn('[WS Socket Error]:', err ? err.message : 'unknown');
  });

  const playerId = 'hero_' + (nextId++);

  ws.on('message', (raw) => {
    ws.isAlive = true;
    ws.lastActive = Date.now();
    try {
      const data = JSON.parse(raw);

      if (data.type === 'ping') {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({
            type: 'pong',
            playersOnline: activePlayers.size,
            ts: Date.now()
          }));
        }
        return;
      }

      if (data.type === 'join') {
        const name = (data.name || 'Hero').slice(0, 15).trim() || 'Hero';
        const classId = data.classId || 'human';
        const sessionToken = data.sessionToken ? String(data.sessionToken).slice(0, 64) : '';

        // 1. Unique Hero Name & Duplicate Prevention (allow seamless reconnect for same sessionToken!):
        let isTaken = false;
        for (const [existingWs, existingP] of activePlayers.entries()) {
          if (existingWs !== ws && existingP.name.toLowerCase() === name.toLowerCase()) {
            const sameSession = sessionToken && existingP.sessionToken && (existingP.sessionToken === sessionToken);
            if (existingWs.readyState === WebSocket.OPEN && !sameSession) {
              isTaken = true;
              break;
            } else {
              // Same player reconnecting (half-open previous socket) or closed stale session: prune cleanly
              activePlayers.delete(existingWs);
              broadcast({
                type: 'player_left',
                id: existingP.id,
                playersOnline: activePlayers.size
              }, ws);
              try { existingWs.terminate(); } catch (e) {}
            }
          }
        }

        if (isTaken) {
          console.log(`[Reject Duplicate] Adventurer name "${name}" is currently in-use.`);
          ws.send(JSON.stringify({
            type: 'name_taken',
            name: name,
            message: `Hero name "${name}" is currently online in the world! Please choose a unique name.`
          }));
          return;
        }

        // Retrieve existing save or create new entry in local DB
        let profile = playerDB[name];
        if (!profile) {
          profile = {
            name,
            classId,
            level: 1,
            gold: 0,
            exp: 0,
            rank: 'RANK F',
            inventory: []
          };
          playerDB[name] = profile;
          saveDB(playerDB);
        }

        const playerData = {
          id: playerId,
          sessionToken,
          name,
          classId,
          x: data.x !== undefined ? data.x : 0,
          y: data.y !== undefined ? data.y : 0.05,
          z: data.z !== undefined ? data.z : 7.5,
          rotY: data.rotY !== undefined ? data.rotY : Math.PI,
          anim: 'idle',
          isRiding: !!data.isRiding,
          level: data.level || profile.level || 1,
          hp: data.hp || 100,
          maxHp: data.maxHp || 100,
          weaponTier: data.weaponTier || 1,
          equipped: data.equipped || {}
        };

        activePlayers.set(ws, playerData);

        // Send initialization packet with existing active players, world time, monsters & siege state
        const others = [];
        activePlayers.forEach((p, otherWs) => {
          if (otherWs !== ws && otherWs.readyState === WebSocket.OPEN) {
            const { sessionToken: _hidden, ...publicPlayer } = p;
            others.push(publicPlayer);
          }
        });

        ws.send(JSON.stringify({
          type: 'init',
          id: playerId,
          playersOnline: activePlayers.size,
          profile,
          existingPlayers: others,
          monsters: globalMonsters,
          monsterPositions: Object.values(monsterSim).map(s => ({
            id: s.id, x: Number(s.x.toFixed(2)), y: Number(s.y.toFixed(2)), z: Number(s.z.toFixed(2)), rotY: Number(s.rotY.toFixed(2)), state: s.state
          })),
          worldTime: {
            timeOfDay: Number(worldTimeState.timeOfDay.toFixed(3)),
            weather: worldTimeState.weather
          },
          siegeRaiders: siegeState.active ? Object.values(siegeState.raiders) : []
        }));

        // Broadcast new player arrival to everyone else
        const { sessionToken: _omit, ...publicJoined } = playerData;
        broadcast({
          type: 'player_joined',
          player: publicJoined,
          playersOnline: activePlayers.size
        }, ws);

        // System server announcement in chat
        broadcast({
          type: 'chat',
          sender: 'SYSTEM',
          classId: 'system',
          text: `✨ ${name} has joined the world!`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
      }

      else if (data.type === 'update') {
        const p = activePlayers.get(ws);
        if (p) {
          p.x = data.x;
          p.y = data.y;
          p.z = data.z;
          p.rotY = data.rotY;
          p.anim = data.anim;
          p.isRiding = !!data.isRiding;
          if (data.level) p.level = data.level;
          if (data.hp !== undefined) p.hp = data.hp;
          if (data.maxHp !== undefined) p.maxHp = data.maxHp;
          if (data.weaponTier !== undefined) p.weaponTier = data.weaponTier;
          if (data.equipped !== undefined) p.equipped = data.equipped;

          broadcast({
            type: 'player_moved',
            id: p.id,
            x: p.x,
            y: p.y,
            z: p.z,
            rotY: p.rotY,
            anim: p.anim,
            isRiding: p.isRiding,
            level: p.level,
            hp: p.hp,
            maxHp: p.maxHp,
            weaponTier: p.weaponTier,
            equipped: p.equipped
          }, ws);
        }
      }

      else if (data.type === 'action') {
        const p = activePlayers.get(ws);
        if (p) {
          broadcast({
            type: 'player_action',
            id: p.id,
            action: data.action, // 'attack', 'skill', 'dodge', 'level_up', 'cheer', etc.
            data: data.data || {}
          }, ws);
        }
      }

      else if (data.type === 'chat') {
        const p = activePlayers.get(ws);
        const text = (data.text || '').slice(0, 120).trim();
        if (p && text) {
          broadcast({
            type: 'chat',
            id: p.id,
            sender: p.name,
            classId: p.classId,
            text: text,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          });
        }
      }

      else if (data.type === 'monster_damage') {
        const p = activePlayers.get(ws);
        const m = globalMonsters[data.monsterId];
        const sim = monsterSim[data.monsterId];
        if (m && !m.isDead) {
          if (sim && p) sim.attackers[p.id] = true;
          if (sim && sim.state !== 'DEAD') {
            sim.state = 'AGGRO';
            if (data.attackerPos) {
              const kdx = sim.x - data.attackerPos.x;
              const kdz = sim.z - data.attackerPos.z;
              const kd = Math.hypot(kdx, kdz) || 1;
              const kb = data.isCrit ? 1.1 : 0.6;
              sim.x += (kdx / kd) * kb;
              sim.z += (kdz / kd) * kb;
              clampMonsterDomain(sim);
            }
          }

          m.hp = Math.max(0, m.hp - data.amount);
          const isKilled = (m.hp <= 0 && !m.isDead);
          const contributors = sim ? Object.keys(sim.attackers) : [];
          const deathPos = sim ? { x: sim.x, y: sim.y, z: sim.z } : null;

          if (isKilled) {
            m.isDead = true;
            if (sim) sim.state = 'DEAD';
            const respawnTime = m.isBoss ? 35000 : 16000;
            setTimeout(() => {
              m.hp = m.maxHp;
              m.isDead = false;
              if (sim) {
                sim.x = sim.spawnX;
                sim.z = sim.spawnZ;
                sim.y = WorldMapConfig.getHeightAt ? WorldMapConfig.getHeightAt(sim.spawnX, sim.spawnZ) : 0.05;
                sim.state = 'IDLE';
                sim.stateTimer = 1.5;
                sim.isEnraged = false;
                sim.attackers = {};
              }
              broadcast({
                type: 'monster_respawn',
                monsterId: data.monsterId
              });
            }, respawnTime);
          }

          broadcast({
            type: 'monster_damaged',
            monsterId: data.monsterId,
            damage: data.amount,
            hp: m.hp,
            maxHp: m.maxHp,
            isCrit: !!data.isCrit,
            isKilled: isKilled,
            killerId: p ? p.id : null,
            attackerName: data.attackerName || 'Hero',
            attackerPos: data.attackerPos,
            contributors,
            deathPos
          }, ws);
        }
      }

      else if (data.type === 'start_siege') {
        const p = activePlayers.get(ws);
        startSouthGateSiege(p ? p.name : 'Hero');
      }

      else if (data.type === 'siege_damage') {
        const p = activePlayers.get(ws);
        const raider = siegeState.active ? siegeState.raiders[data.raiderId] : null;
        if (raider && !raider.isDead) {
          if (p) siegeState.participants[p.id] = p.name;
          raider.hp = Math.max(0, raider.hp - (data.amount || 0));
          const killed = raider.hp <= 0;
          if (killed) raider.isDead = true;

          broadcast({
            type: 'siege_damaged',
            raiderId: raider.id,
            damage: data.amount || 0,
            hp: raider.hp,
            maxHp: raider.maxHp,
            isCrit: !!data.isCrit,
            isKilled: killed
          });

          const allCleared = Object.values(siegeState.raiders).every(r => r.isDead);
          if (allCleared && siegeState.active) {
            siegeState.active = false;
            broadcast({
              type: 'siege_complete',
              participants: Object.keys(siegeState.participants),
              goldReward: 120,
              expReward: 180
            });
            broadcast({
              type: 'chat',
              sender: 'SYSTEM',
              classId: 'system',
              text: `🏆 [SOUTH GATE VICTORY] The Goblin Siege has been repelled! Defenders earned +120G & +180 EXP!`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            });
          }
        }
      }

      else if (data.type === 'monster_sync') {
        if (data.monsters && Array.isArray(data.monsters)) {
          broadcast({
            type: 'monster_sync',
            monsters: data.monsters
          }, ws);
        }
      }

      else if (data.type === 'save_profile') {
        const p = activePlayers.get(ws);
        if (p && data.profile) {
          playerDB[p.name] = { ...playerDB[p.name], ...data.profile };
          saveDB(playerDB);
        }
      }
    } catch (err) {
      console.error('WebSocket Error:', err);
    }
  });

  ws.on('close', () => {
    const p = activePlayers.get(ws);
    if (p) {
      activePlayers.delete(ws);
      broadcast({
        type: 'player_left',
        id: p.id,
        playersOnline: activePlayers.size
      });
      broadcast({
        type: 'chat',
        sender: 'SYSTEM',
        classId: 'system',
        text: `🚪 ${p.name} has left the world.`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    }
  });
});

server.listen(PORT, () => {
  console.log(`Isekai 3D Multiplayer Server running at http://localhost:${PORT}/`);
});
