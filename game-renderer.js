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
    var difficulty;
    var is3DMode;
    var cameraYaw;
    var cameraPitch;
    var closestInteractionTarget;
    var hasClearedFog;
    var staticCanvas = null;
    var staticMapKey = '';
    var firstPersonRenderer = global.FogboundFirstPersonRenderer.create();
    var paint = global.FogboundRendererPaint;
  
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
      difficulty = frame.difficulty;
      is3DMode = frame.is3DMode;
      cameraYaw = frame.cameraYaw;
      cameraPitch = frame.cameraPitch;
      closestInteractionTarget = frame.closestInteractionTarget;
      hasClearedFog = frame.hasClearedFog;
    }
  
    function drawWorld() {
      if (!ctx) return;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      ctx.clearRect(0, 0, viewportWidth, viewportHeight);
      if (is3DMode) {
        drawFirstPerson();
        return;
      }
      ctx.fillStyle = '#0a0f14';
      ctx.fillRect(0, 0, viewportWidth, viewportHeight);
      ctx.save();
      ctx.translate(viewportWidth / 2, viewportHeight / 2);
      ctx.scale(tileScale, tileScale);
      ctx.translate(-(player.x + 0.5) * TILE, -(player.y + 0.5) * TILE);
      if (ensureStaticMap()) ctx.drawImage(staticCanvas, 0, 0);
      else {
        paint.drawFloor(ctx, scene, COLS, ROWS, TILE);
        paint.drawWalls(ctx, scene, walls, TILE);
        if (scene === 'arena') {
          traps.forEach(function (trap) { paint.drawTrap(ctx, TILE, trap); });
          portals.forEach(function (portal) { paint.drawPortal(ctx, TILE, portal); });
        }
      }
      drawBuildings();
      if (scene === 'arena') {
        enemies.forEach(function (enemy) {
          if (enemy.attackEffect) paint.drawSwordEffect(ctx, TILE, DIRECTIONS, enemy.attackEffect, performance.now());
        });
        swordEffects.forEach(function (effect) { paint.drawSwordEffect(ctx, TILE, DIRECTIONS, effect, performance.now()); });
        enemies.forEach(function (enemy) { paint.drawEnemy(ctx, TILE, tileScale, enemy); });
      } else {
        if (hasClearedFog()) drawMemorialStone();
        VILLAGE_NPCS.forEach(function (npc) { paint.drawNpc(ctx, TILE, tileScale, npc); });
        if (runner) paint.drawRunner(ctx, TILE, tileScale, runner);
      }
      paint.drawBuildingEffects(ctx, TILE, buildings, usedBuildingEffects, villageBlessingClaimed);
      paint.drawPlayer(ctx, TILE, DIRECTIONS, player);
      var nearby = mode === 'village' ? closestInteractionTarget() : null;
      if (nearby) {
        ctx.fillStyle = 'rgba(245, 225, 180, .96)';
        ctx.strokeStyle = 'rgba(35, 23, 14, .9)';
        ctx.lineWidth = 3 / tileScale;
        ctx.font = (12 / tileScale) + 'px "KaiTi", "楷体", "Noto Sans SC", sans-serif';
        ctx.textAlign = 'center';
        var prompt = 'E · ' + (nearby.type === 'npc' ? '交谈' : '进入 ' + nearby.name);
        ctx.strokeText(prompt, (player.x + 0.5) * TILE, (player.y - 0.55) * TILE);
        ctx.fillText(prompt, (player.x + 0.5) * TILE, (player.y - 0.55) * TILE);
      }
      ctx.restore();
      drawFog();
    }

    function castRay(angle) {
      return paint.castRay(player, COLS, ROWS, walls, buildings, angle);
    }

    function drawFirstPerson() {
      firstPersonRenderer.draw(getFrame(), castRay);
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
        paint.drawFloor(ctx, scene, COLS, ROWS, TILE);
        paint.drawWalls(ctx, scene, walls, TILE);
        if (scene === 'arena') {
          traps.forEach(function (trap) { paint.drawTrap(ctx, TILE, trap); });
          portals.forEach(function (portal) { paint.drawPortal(ctx, TILE, portal); });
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
      fog.addColorStop(0, 'rgba(0, 2, 4, .04)');
      fog.addColorStop(.48, 'rgba(0, 2, 4, .24)');
      fog.addColorStop(.78, 'rgba(0, 2, 4, .82)');
      fog.addColorStop(.92, 'rgba(0, 2, 4, .96)');
      fog.addColorStop(1, 'rgba(0, 1, 3, 1)');
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, viewportWidth, viewportHeight);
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
          ctx.font = 'bold 12px system-ui, "Microsoft YaHei UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.strokeStyle = 'rgba(20, 15, 11, .95)';
          ctx.lineWidth = 3;
          ctx.strokeText(building.name, x + width / 2, y + height - 7);
          ctx.fillText(building.name, x + width / 2, y + height - 7);
        }
        ctx.restore();
      });
    }
  
    return function render() {
      syncFrame();
      drawWorld();
    };
  }

  global.FogboundRenderer = { create: createRenderer };
})(window);
