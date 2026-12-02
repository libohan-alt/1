(function (global) {
  'use strict';

  function createRenderer(getFrame) {
    var ctx;
    var TILE;
    var COLS;
    var ROWS;
    var BASE_FOG_RADIUS;
    var FOG_RADIUS_PER_BOSS;
    var DIRECTIONS;
    var VILLAGE_NPCS;
    var scene;
    var player;
    var enemies;
    var traps;
    var portals;
    var walls;
    var buildings;
    var usedBuildingEffects;
    var villageBlessingClaimed;
    var runner;
    var save;
    var swordEffects;
    var mode;
    var viewportWidth;
    var viewportHeight;
    var pixelRatio;
    var tileScale;
    var closestNpc;
    var hasClearedFog;
    var staticCanvas = null;
    var staticMapKey = '';
  
    function syncFrame() {
      var frame = getFrame();
      ctx = frame.ctx;
      TILE = frame.TILE;
      COLS = frame.COLS;
      ROWS = frame.ROWS;
      BASE_FOG_RADIUS = frame.BASE_FOG_RADIUS;
      FOG_RADIUS_PER_BOSS = frame.FOG_RADIUS_PER_BOSS;
      DIRECTIONS = frame.DIRECTIONS;
      VILLAGE_NPCS = frame.VILLAGE_NPCS;
      scene = frame.scene;
      player = frame.player;
      enemies = frame.enemies;
      traps = frame.traps;
      portals = frame.portals;
      walls = frame.walls;
      buildings = frame.buildings;
      usedBuildingEffects = frame.usedBuildingEffects;
      villageBlessingClaimed = frame.villageBlessingClaimed;
      runner = frame.runner;
      save = frame.save;
      swordEffects = frame.swordEffects;
      mode = frame.mode;
      viewportWidth = frame.viewportWidth;
      viewportHeight = frame.viewportHeight;
      pixelRatio = frame.pixelRatio;
      tileScale = frame.tileScale;
      closestNpc = frame.closestNpc;
      hasClearedFog = frame.hasClearedFog;
    }
  
    function drawBuildingEffects() {
      buildings.forEach(function (building) {
        var effect = building.effect;
        if (!effect || (effect.kind === 'blessing' && villageBlessingClaimed) ||
            (effect.kind !== 'blessing' && usedBuildingEffects.has(effect.name))) return;
        var x = (effect.x + 0.5) * TILE;
        var y = (effect.y + 0.5) * TILE;
        ctx.save();
        ctx.fillStyle = effect.kind === 'exposed' ? 'rgba(177, 82, 86, .22)' : 'rgba(118, 177, 185, .2)';
        ctx.beginPath();
        ctx.arc(x, y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = effect.kind === 'exposed' ? '#c87878' : '#9bc4c8';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = effect.kind === 'exposed' ? '#e5a19b' : '#d4e4dc';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(effect.icon, x, y);
        ctx.restore();
      });
    }
  
    function drawWorld() {
      if (!ctx) return;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, viewportWidth, viewportHeight);
      ctx.fillStyle = '#0a0f14';
      ctx.fillRect(0, 0, viewportWidth, viewportHeight);
      ctx.save();
      ctx.translate(viewportWidth / 2, viewportHeight / 2);
      ctx.scale(tileScale, tileScale);
      ctx.translate(-(player.x + 0.5) * TILE, -(player.y + 0.5) * TILE);
      if (ensureStaticMap()) ctx.drawImage(staticCanvas, 0, 0);
      else {
        drawFloor();
        drawWalls();
        drawBuildings();
        if (scene === 'arena') {
          traps.forEach(drawTrap);
          portals.forEach(drawPortal);
        }
      }
      if (scene === 'arena') {
        enemies.forEach(function (enemy) {
          if (enemy.attackEffect) drawSwordEffect(enemy.attackEffect, performance.now());
        });
        swordEffects.forEach(function (effect) { drawSwordEffect(effect, performance.now()); });
        enemies.forEach(drawEnemy);
      } else {
        if (hasClearedFog()) drawMemorialStone();
        VILLAGE_NPCS.forEach(drawNpc);
        if (runner) drawRunner();
      }
      drawBuildingEffects();
      drawPlayer();
      var nearby = mode === 'village' ? closestNpc() : null;
      if (nearby) {
        ctx.fillStyle = 'rgba(207, 220, 226, .9)';
        ctx.font = (12 / tileScale) + 'px "KaiTi", "楷体", "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('E · 交谈', (player.x + 0.5) * TILE, (player.y - 0.55) * TILE);
      }
      ctx.restore();
      drawFog();
    }

    function ensureStaticMap() {
      if (!staticCanvas) {
        staticCanvas = document.createElement('canvas');
      }
      if (typeof staticCanvas.getContext !== 'function') {
        staticCanvas = null;
        return false;
      }
      if (staticCanvas.width !== COLS * TILE) staticCanvas.width = COLS * TILE;
      if (staticCanvas.height !== ROWS * TILE) staticCanvas.height = ROWS * TILE;
      var mapKey = JSON.stringify([
        COLS, ROWS, TILE, scene,
        Array.from(walls),
        buildings.map(function (building) {
          return [building.x, building.y, building.width, building.height,
            building.style, building.name];
        }),
        scene === 'arena' ? traps.map(function (trap) { return [trap.x, trap.y]; }) : [],
        scene === 'arena' ? portals.map(function (portal) { return [portal.x, portal.y]; }) : []
      ]);
      if (mapKey === staticMapKey) return Boolean(staticCanvas.getContext('2d'));
      var mapContext = staticCanvas.getContext('2d');
      if (!mapContext) return false;
      var visibleContext = ctx;
      ctx = mapContext;
      try {
        ctx.clearRect(0, 0, staticCanvas.width, staticCanvas.height);
        drawFloor();
        drawWalls();
        drawBuildings();
        if (scene === 'arena') {
          traps.forEach(drawTrap);
          portals.forEach(drawPortal);
        }
      } finally {
        ctx = visibleContext;
      }
      staticMapKey = mapKey;
      return true;
    }
  
    function drawMemorialStone() {
      var x = 2 * TILE;
      var y = 5 * TILE;
      var face = ctx.createLinearGradient(x + 7, y + 4, x + 36, y + 33);
      face.addColorStop(0, '#9ba1a0');
      face.addColorStop(.28, '#69747a');
      face.addColorStop(.72, '#465158');
      face.addColorStop(1, '#303a40');
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, .48)';
      ctx.beginPath();
      ctx.ellipse(x + TILE / 2, y + TILE - 2, 19, 6, 0, 0, Math.PI * 2);
      ctx.fill();
  
      ctx.fillStyle = '#343d42';
      ctx.fillRect(x + 3, y + 31, 34, 5);
      ctx.fillStyle = '#879194';
      ctx.fillRect(x + 5, y + 31, 30, 2);
      ctx.fillStyle = '#4c565b';
      ctx.fillRect(x + 7, y + 36, 26, 3);
  
      ctx.fillStyle = face;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 31);
      ctx.lineTo(x + 9, y + 10);
      ctx.lineTo(x + 15, y + 4);
      ctx.lineTo(x + 31, y + 4);
      ctx.lineTo(x + 36, y + 10);
      ctx.lineTo(x + 34, y + 31);
      ctx.closePath();
      ctx.fill();
  
      ctx.strokeStyle = 'rgba(220, 225, 217, .58)';
      ctx.lineWidth = 1;
      ctx.stroke();
  
      ctx.strokeStyle = 'rgba(226, 225, 208, .32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 11);
      ctx.lineTo(x + 16, y + 7);
      ctx.lineTo(x + 30, y + 7);
      ctx.lineTo(x + 33, y + 11);
      ctx.lineTo(x + 32, y + 28);
      ctx.lineTo(x + 11, y + 28);
      ctx.closePath();
      ctx.stroke();
  
      ctx.fillStyle = '#d4cda9';
      ctx.beginPath();
      ctx.moveTo(x + 22, y + 10);
      ctx.lineTo(x + 24, y + 12);
      ctx.lineTo(x + 22, y + 14);
      ctx.lineTo(x + 20, y + 12);
      ctx.closePath();
      ctx.fill();
  
      if (save.comprehensiveDefeated) {
        ctx.fillStyle = '#e6dfc3';
        ctx.font = 'bold 10px "KaiTi", "楷体", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(20, 24, 23, .9)';
        ctx.shadowBlur = 2;
        ctx.fillText((save.surname || '雾村').slice(0, 2), x + TILE / 2, y + 21);
        ctx.shadowBlur = 0;
      }
      ctx.strokeStyle = 'rgba(226, 225, 208, .55)';
      ctx.beginPath();
      ctx.moveTo(x + 16, y + 27);
      ctx.lineTo(x + 26, y + 27);
      ctx.stroke();
      ctx.restore();
    }
  
    function drawFog() {
      if (hasClearedFog()) return;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      var centerX = viewportWidth / 2;
      var centerY = viewportHeight / 2;
      var radius = TILE * (BASE_FOG_RADIUS + save.bossDefeats * FOG_RADIUS_PER_BOSS) * tileScale;
      var fog = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
      fog.addColorStop(0, 'rgba(3, 6, 10, .08)');
      fog.addColorStop(.7, 'rgba(3, 6, 10, .18)');
      fog.addColorStop(.92, 'rgba(3, 6, 10, .9)');
      fog.addColorStop(1, 'rgba(3, 6, 10, 1)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, viewportWidth, viewportHeight);
    }
  
    function drawFloor() {
      for (var y = 0; y < ROWS; y++) {
        for (var x = 0; x < COLS; x++) {
          var shade = ((x * 17 + y * 31) % 4) * 2;
          ctx.fillStyle = scene === 'arena'
            ? 'rgb(' + (19 + shade) + ',' + (27 + shade) + ',' + (33 + shade) + ')'
            : 'rgb(' + (24 + shade) + ',' + (34 + shade) + ',' + (40 + shade) + ')';
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
          ctx.strokeStyle = 'rgba(151, 174, 184, .045)';
          ctx.strokeRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
          if ((x * 7 + y * 11) % 19 === 0) {
            ctx.fillStyle = 'rgba(196, 209, 211, .08)';
            ctx.fillRect(x * TILE + 8, y * TILE + 27, 2, 2);
          }
        }
      }
    }
  
    function drawWalls() {
      walls.forEach(function (position) {
        var parts = position.split(',');
        var x = Number(parts[0]) * TILE;
        var y = Number(parts[1]) * TILE;
        ctx.fillStyle = scene === 'arena' ? '#11171d' : '#182127';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = 'rgba(167, 184, 192, .08)';
        ctx.fillRect(x + 3, y + 3, TILE - 6, 3);
        ctx.strokeStyle = 'rgba(0, 0, 0, .45)';
        ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
      });
    }
  
    function drawBuildings() {
      buildings.forEach(function (building) {
        var x = building.x * TILE;
        var y = building.y * TILE;
        var width = building.width * TILE;
        var height = building.height * TILE;
        var ruined = building.style === 'ruin';
        var wallColor = ruined ? '#1a1b20' : '#263039';
        var roofColor = ruined ? '#30282d' : '#34444b';
        var edgeColor = ruined ? '#80605b' : '#8b9b9d';
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, .48)';
        ctx.fillRect(x - 3, y + height - 4, width + 7, 8);
        ctx.fillStyle = wallColor;
        ctx.fillRect(x + 4, y + 12, width - 8, height - 12);
        ctx.fillStyle = roofColor;
        ctx.beginPath();
        ctx.moveTo(x, y + 15);
        ctx.lineTo(x + width * .18, y);
        ctx.lineTo(x + width * .78, y + 2);
        ctx.lineTo(x + width, y + 16);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 0, 0, .58)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = ruined ? '#101217' : '#11191e';
        ctx.fillRect(x + width * .42, y + height * .48, width * .18, height * .52 - 5);
        ctx.fillStyle = edgeColor;
        ctx.globalAlpha = .45;
        ctx.fillRect(x + 9, y + 21, Math.max(4, width * .15), 3);
        ctx.fillRect(x + width - 14, y + 21, 5, Math.max(5, height * .22));
        ctx.globalAlpha = 1;
        if (ruined) {
          ctx.strokeStyle = 'rgba(177, 108, 99, .35)';
          ctx.beginPath();
          ctx.moveTo(x + width * .67, y + 8);
          ctx.lineTo(x + width * .58, y + 20);
          ctx.lineTo(x + width * .72, y + 29);
          ctx.stroke();
        }
        if (building.style === 'clocktower') {
          ctx.fillStyle = '#39474d';
          ctx.fillRect(x + width * .34, y - 18, width * .32, 34);
          ctx.fillStyle = '#59686d';
          ctx.beginPath();
          ctx.moveTo(x + width * .25, y - 16);
          ctx.lineTo(x + width * .5, y - 29);
          ctx.lineTo(x + width * .75, y - 16);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#9baba8';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x + width * .5, y - 4, 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + width * .5, y - 4);
          ctx.lineTo(x + width * .5, y - 9);
          ctx.moveTo(x + width * .5, y - 4);
          ctx.lineTo(x + width * .5 + 4, y - 2);
          ctx.stroke();
        } else if (building.style === 'temple') {
          ctx.fillStyle = '#704e47';
          ctx.beginPath();
          ctx.moveTo(x - 3, y + 13);
          ctx.lineTo(x + width * .5, y - 3);
          ctx.lineTo(x + width + 3, y + 13);
          ctx.lineTo(x + width - 2, y + 11);
          ctx.lineTo(x + width * .5, y + 3);
          ctx.lineTo(x + 2, y + 11);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#8b6a58';
          ctx.fillRect(x + 9, y + 16, 5, height * .32);
          ctx.fillRect(x + width - 14, y + 16, 5, height * .32);
        } else if (building.style === 'market') {
          ctx.fillStyle = '#8a6450';
          ctx.fillRect(x + 7, y + 21, width - 14, 11);
          ctx.fillStyle = '#b78362';
          for (var awning = 0; awning < 4; awning++) {
            ctx.fillRect(x + 8 + awning * ((width - 16) / 4), y + 21, (width - 16) / 8, 11);
          }
        } else if (building.style === 'school') {
          ctx.fillStyle = '#a5b4ac';
          ctx.fillRect(x + 12, y + 22, 10, 11);
          ctx.fillRect(x + width - 22, y + 22, 10, 11);
          ctx.strokeStyle = '#47565a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + 17, y + 22);
          ctx.lineTo(x + 17, y + 33);
          ctx.moveTo(x + width - 22, y + 27);
          ctx.lineTo(x + width - 12, y + 27);
          ctx.stroke();
        } else if (building.style === 'hall') {
          ctx.fillStyle = '#9a7957';
          ctx.fillRect(x + width * .32, y + 22, width * .36, 12);
          ctx.strokeStyle = 'rgba(226, 205, 163, .65)';
          ctx.strokeRect(x + width * .32, y + 22, width * .36, 12);
        }
        if (building.name) {
          ctx.fillStyle = '#e0d3ae';
          ctx.font = 'bold 9px "KaiTi", "楷体", serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(0, 0, 0, .8)';
          ctx.shadowBlur = 2;
          ctx.fillText(building.name, x + width / 2, y + height - 7);
        }
        ctx.restore();
      });
    }
  
    function drawTrap(trap) {
      var cx = (trap.x + 0.5) * TILE;
      var cy = (trap.y + 0.5) * TILE;
      ctx.fillStyle = 'rgba(130, 48, 57, .42)';
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(198, 111, 112, .68)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 5);
      ctx.lineTo(cx + 7, cy + 6);
      ctx.moveTo(cx + 7, cy - 7);
      ctx.lineTo(cx - 6, cy + 8);
      ctx.stroke();
    }
  
    function drawPortal(portal) {
      var cx = (portal.x + 0.5) * TILE;
      var cy = (portal.y + 0.5) * TILE;
      ctx.strokeStyle = 'rgba(116, 182, 198, .78)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 11, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(64, 120, 139, .2)';
      ctx.fill();
    }
  
    function drawNpc(npc) {
      var cx = (npc.x + 0.5) * TILE;
      var cy = (npc.y + 0.5) * TILE;
      ctx.fillStyle = 'rgba(0, 0, 0, .34)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 9, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = npc.color;
      ctx.beginPath();
      ctx.arc(cx, cy - 3, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#28333a';
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy + 12);
      ctx.lineTo(cx - 7, cy + 1);
      ctx.lineTo(cx + 7, cy + 1);
      ctx.lineTo(cx + 12, cy + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d7e0e1';
      ctx.font = (11 / tileScale) + 'px "KaiTi", "楷体", "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(npc.name, cx, cy + 27);
    }
  
    function drawRunner() {
      drawNpc({
        x: runner.x,
        y: runner.y,
        name: '赶来的村民',
        color: '#c18e68'
      });
    }
  
    function drawEnemy(enemy) {
      if (!enemy.alive) return;
      var cx = (enemy.x + 0.5) * TILE;
      var cy = (enemy.y + 0.5) * TILE;
      ctx.fillStyle = 'rgba(0, 0, 0, .45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 10, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = enemy.color;
      ctx.beginPath();
      if (enemy.kind === 'boss') {
        ctx.moveTo(cx, cy - 16);
        ctx.lineTo(cx + 15, cy - 3);
        ctx.lineTo(cx + 11, cy + 14);
        ctx.lineTo(cx, cy + 18);
        ctx.lineTo(cx - 11, cy + 14);
        ctx.lineTo(cx - 15, cy - 3);
        ctx.closePath();
      } else {
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.fillStyle = '#f2d6c6';
      ctx.fillRect(cx - 5, cy - 4, 3, 3);
      ctx.fillRect(cx + 3, cy - 4, 3, 3);
      ctx.fillStyle = 'rgba(0, 0, 0, .58)';
      ctx.fillRect(cx - 15, cy - 23, 30, 4);
      ctx.fillStyle = enemy.kind === 'boss' ? '#b54e58' : '#bd885c';
      ctx.fillRect(cx - 15, cy - 23, 30 * (enemy.hp / enemy.maxHp), 4);
      if (enemy.kind === 'boss') {
        ctx.fillStyle = 'rgba(233, 226, 218, .85)';
        ctx.font = (10 / tileScale) + 'px "KaiTi", "楷体", "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(enemy.name, cx, cy - 27);
      }
    }
  
    function drawSwordEffect(effect, now) {
      var progress = Math.max(0, Math.min(1, (now - effect.started) / effect.duration));
      var radius = Math.max(3, effect.maxRadius * progress);
      var centerX = (effect.x + 0.5) * TILE;
      var centerY = (effect.y + 0.5) * TILE;
      var direction = DIRECTIONS[effect.direction];
      var angle = Math.atan2(direction.y, direction.x);
      var halfArc = Math.PI / 3;
      ctx.save();
      ctx.globalAlpha = (1 - progress * 0.65) * 0.82;
      ctx.fillStyle = effect.team === 'player' ? '#d9f3f5' : '#cf6466';
      ctx.strokeStyle = effect.team === 'player' ? '#efffff' : '#ef8580';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, angle - halfArc, angle + halfArc);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  
    function drawPlayer() {
      var cx = (player.x + 0.5) * TILE;
      var cy = (player.y + 0.5) * TILE;
      ctx.fillStyle = 'rgba(0, 0, 0, .42)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 10, 14, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d8dfe0';
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#54717b';
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 13);
      ctx.lineTo(cx - 8, cy - 1);
      ctx.lineTo(cx + 8, cy - 1);
      ctx.lineTo(cx + 10, cy + 13);
      ctx.closePath();
      ctx.fill();
      var vector = DIRECTIONS[player.facing];
      ctx.strokeStyle = '#d9e3e3';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + vector.x * 8, cy + vector.y * 5);
      ctx.lineTo(cx + vector.x * 18, cy + vector.y * 13);
      ctx.stroke();
    }
  
    return function render() {
      syncFrame();
      drawWorld();
    };
  }

  global.FogboundRenderer = { create: createRenderer };
})(window);
