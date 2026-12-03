(function (global) {
  'use strict';

  function createFirstPersonRenderer() {
    var ctx, TILE, COLS, ROWS, BASE_FOG_RADIUS, FOG_RADIUS_PER_BOSS;
    var DIRECTIONS, VILLAGE_NPCS, scene, player, enemies, traps, portals, walls, buildings;
    var usedBuildingEffects, villageBlessingClaimed, runner, save, swordEffects, mode;
    var viewportWidth, viewportHeight, pixelRatio, tileScale, difficulty, is3DMode;
    var cameraYaw, cameraPitch, closestInteractionTarget, hasClearedFog, castRay;
    var art;

    function drawFirstPerson() {
      var horizon = viewportHeight * (.5 + cameraPitch);
      var fieldOfView = Math.PI / 3;
      var focalLength = viewportWidth / (2 * Math.tan(fieldOfView / 2));
      var zBuffer = [];
      var rayCount = Math.min(960, Math.ceil(viewportWidth));
      var columnWidth = viewportWidth / rayCount;
      ctx.fillStyle = '#101a21';
      ctx.fillRect(0, 0, viewportWidth, horizon);
      var skyGlow = ctx.createLinearGradient(0, 0, 0, horizon);
      skyGlow.addColorStop(0, '#0b1117');
      skyGlow.addColorStop(.72, '#1b2b34');
      skyGlow.addColorStop(1, '#34454b');
      ctx.fillStyle = skyGlow;
      ctx.fillRect(0, 0, viewportWidth, horizon);
      var ground = ctx.createLinearGradient(0, horizon, 0, viewportHeight);
      ground.addColorStop(0, '#3a3935');
      ground.addColorStop(1, '#101518');
      ctx.fillStyle = ground;
      ctx.fillRect(0, horizon, viewportWidth, viewportHeight - horizon);

      for (var column = 0; column < rayCount; column++) {
        var screenX = (column + .5) * columnWidth;
        var cameraOffset = (2 * screenX / viewportWidth) - 1;
        var rayAngle = cameraYaw + Math.atan(cameraOffset * Math.tan(fieldOfView / 2));
        var hit = castRay(rayAngle);
        var distance = Math.max(.2, hit.distance * Math.cos(rayAngle - cameraYaw));
        var wallHeight = Math.min(viewportHeight * 3, focalLength / distance);
        var wallTop = horizon - wallHeight / 2;
        var shade = hit.side ? .72 : 1;
        var wallColor = wallColorFor(hit.building, hit.x, hit.y);
        ctx.fillStyle = art.shadeColor(wallColor, shade);
        ctx.fillRect(column * columnWidth, wallTop, columnWidth + .5, wallHeight);
        ctx.fillStyle = 'rgba(0, 0, 0, .13)';
        ctx.fillRect(column * columnWidth, wallTop, columnWidth + .5, Math.max(1, wallHeight * .025));
        ctx.fillStyle = 'rgba(210, 224, 225, .06)';
        ctx.fillRect(column * columnWidth, wallTop + wallHeight * .36,
          columnWidth + .5, Math.max(1, wallHeight * .008));
        ctx.fillStyle = 'rgba(0, 0, 0, .1)';
        ctx.fillRect(column * columnWidth, wallTop + wallHeight * .7,
          columnWidth + .5, Math.max(1, wallHeight * .01));
        zBuffer[column] = distance;
      }
      drawFirstPersonLandmarks(horizon, focalLength, fieldOfView, zBuffer);
      drawFirstPersonActors(horizon, focalLength, fieldOfView, zBuffer);
      drawAtmosphericFog();
      drawFirstPersonOverlay(horizon);
    }

    function drawAtmosphericFog() {
      if (hasClearedFog()) return;
      var centerX = viewportWidth / 2;
      var centerY = viewportHeight / 2;
      var radius = Math.sqrt(viewportWidth * viewportWidth + viewportHeight * viewportHeight) * .58;
      var fog = ctx.createRadialGradient(centerX, centerY, radius * .18,
        centerX, centerY, radius);
      fog.addColorStop(0, 'rgba(0, 2, 5, .03)');
      fog.addColorStop(.38, 'rgba(0, 2, 5, .16)');
      fog.addColorStop(.68, 'rgba(0, 2, 5, .62)');
      fog.addColorStop(.86, 'rgba(0, 1, 3, .9)');
      fog.addColorStop(1, 'rgba(0, 1, 3, 1)');
      ctx.save();
      ctx.fillStyle = fog;
      ctx.fillRect(0, 0, viewportWidth, viewportHeight);
      ctx.restore();
    }

    function wallColorFor(building, x, y) {
      if (!building) return ((x + y) % 2) ? '#39464b' : '#303d43';
      return {
        clocktower: '#4b6269',
        hall: '#55564f',
        temple: '#574247',
        market: '#704846',
        school: '#3d5a5a',
        village: '#3b555d',
        ruin: '#484348'
      }[building.style] || '#3b4b52';
    }

    function wrapAngle(angle) {
      while (angle > Math.PI) angle -= Math.PI * 2;
      while (angle < -Math.PI) angle += Math.PI * 2;
      return angle;
    }

    function drawFirstPersonLandmarks(horizon, focalLength, fieldOfView, zBuffer) {
      buildings.forEach(function (building) {
        if (!building.name) return;
        var targetX = building.x + building.width / 2;
        var targetY = building.y + building.height / 2;
        var dx = targetX - (player.x + .5);
        var dy = targetY - (player.y + .5);
        var distance = Math.sqrt(dx * dx + dy * dy);
        var angle = wrapAngle(Math.atan2(dy, dx) - cameraYaw);
        if (Math.abs(angle) >= fieldOfView / 2 || distance < .1) return;
        var hit = castRay(cameraYaw + angle);
        if (hit.building !== building || hit.distance > distance + 1.5) return;
        var depth = Math.max(.5, hit.distance);
        var wallHeight = Math.min(viewportHeight * 2, focalLength / depth);
        var centerX = viewportWidth / 2 + Math.tan(angle) * focalLength;
        var column = Math.max(0, Math.min(zBuffer.length - 1,
          Math.floor(centerX / (viewportWidth / zBuffer.length))));
        if (zBuffer[column] + .18 < depth) return;
        var signWidth = Math.min(220, Math.max(70, wallHeight * .78));
        var signHeight = Math.max(24, Math.min(42, wallHeight * .17));
        var signY = horizon + wallHeight * .13;
        ctx.fillStyle = 'rgba(8, 15, 20, .92)';
        ctx.fillRect(centerX - signWidth / 2, signY, signWidth, signHeight);
        ctx.strokeStyle = '#91b2bd';
        ctx.lineWidth = 1;
        ctx.strokeRect(centerX - signWidth / 2, signY, signWidth, signHeight);
        ctx.fillStyle = '#d8e6e8';
        ctx.font = 'bold ' + Math.max(12, Math.min(18, signHeight * .48)) +
          'px system-ui, "Microsoft YaHei UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(building.name, centerX, signY + signHeight / 2);
      });
    }

    function drawFirstPersonActors(horizon, focalLength, fieldOfView, zBuffer) {
      var actors = [];
      if (scene === 'arena') {
        enemies.forEach(function (enemy) {
          if (enemy.alive) actors.push({ x: enemy.x, y: enemy.y, kind: enemy.kind, actor: enemy });
        });
        traps.forEach(function (trap) {
          actors.push({ x: trap.x, y: trap.y, kind: 'trap', actor: trap });
        });
        portals.forEach(function (portal) {
          actors.push({ x: portal.x, y: portal.y, kind: 'portal', actor: portal });
        });
      } else {
        VILLAGE_NPCS.forEach(function (npc) {
          actors.push({ x: npc.x, y: npc.y, kind: 'npc', actor: npc });
        });
        if (runner) actors.push({ x: runner.x, y: runner.y, kind: 'runner', actor: runner });
        if (hasClearedFog()) actors.push({ x: 2, y: 5, kind: 'memorial', actor: save });
      }
      actors.sort(function (a, b) {
        return distanceFromPlayer(b) - distanceFromPlayer(a);
      });
      actors.forEach(function (item) {
        var dx = item.x + .5 - (player.x + .5);
        var dy = item.y + .5 - (player.y + .5);
        var distance = Math.sqrt(dx * dx + dy * dy);
        var angle = wrapAngle(Math.atan2(dy, dx) - cameraYaw);
        if (Math.abs(angle) >= fieldOfView * .56 || distance < .35) return;
        var screenX = viewportWidth / 2 + Math.tan(angle) * focalLength;
        if (screenX < -viewportWidth * .1 || screenX > viewportWidth * 1.1) return;
        var ray = castRay(cameraYaw + angle);
        if (ray.distance + .18 < distance) return;
        var column = Math.max(0, Math.min(zBuffer.length - 1,
          Math.floor(screenX / (viewportWidth / zBuffer.length))));
        if (zBuffer[column] + .18 < distance) return;
        drawFirstPersonActor(item, screenX, horizon, focalLength, distance);
      });
    }

    function distanceFromPlayer(item) {
      var dx = item.x - player.x;
      var dy = item.y - player.y;
      return dx * dx + dy * dy;
    }

    function drawFirstPersonActor(item, screenX, horizon, focalLength, distance) {
      var scale = focalLength / Math.max(.5, distance);
      var baseY = horizon + scale * .24;
      var height = scale * (item.kind === 'boss' ? .92 : item.kind === 'minion' ? .55 :
        item.kind === 'npc' || item.kind === 'runner' ? .72 : item.kind === 'memorial' ? .8 : .3);
      if (item.kind === 'trap') {
        ctx.fillStyle = 'rgba(166, 68, 71, .8)';
        ctx.beginPath();
        ctx.ellipse(screenX, baseY - height * .2, height * .38, height * .16, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      if (item.kind === 'portal') {
        ctx.strokeStyle = '#82c6d5';
        ctx.lineWidth = Math.max(2, height * .08);
        ctx.beginPath();
        ctx.ellipse(screenX, baseY - height * .45, height * .28, height * .5, 0, 0, Math.PI * 2);
        ctx.stroke();
        return;
      }
      if (item.kind === 'memorial') {
        ctx.fillStyle = '#73828a';
        ctx.fillRect(screenX - height * .22, baseY - height, height * .44, height);
        ctx.strokeStyle = '#bdcbd0';
        ctx.strokeRect(screenX - height * .22, baseY - height, height * .44, height);
        return;
      }
      var enemy = item.actor;
      var isEnemy = item.kind === 'boss' || item.kind === 'minion';
      var width = height * (item.kind === 'boss' ? .64 : .48);
      var top = baseY - height;
      art.drawFirstPersonPerson(ctx, item, screenX, top, baseY, width, height, distance);
      if (isEnemy) {
        var barWidth = width * 1.3;
        ctx.fillStyle = 'rgba(0, 0, 0, .75)';
        ctx.fillRect(screenX - barWidth / 2, top - 7, barWidth, 4);
        ctx.fillStyle = item.kind === 'boss' ? '#d96970' : '#d59a70';
        ctx.fillRect(screenX - barWidth / 2, top - 7,
          barWidth * Math.max(0, enemy.hp / enemy.maxHp), 4);
        if (distance < 7) {
          ctx.fillStyle = '#edf4f4';
          ctx.font = 'bold ' + Math.max(11, Math.min(16, 15 / distance * 3)) +
            'px system-ui, "Microsoft YaHei UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(enemy.name, screenX, top - 12);
        }
      } else if ((item.kind === 'npc' || item.kind === 'runner') && distance < 8) {
        ctx.fillStyle = '#edf4f4';
        ctx.font = 'bold ' + Math.max(12, Math.min(21, 20 / distance * 3)) +
          'px system-ui, "Microsoft YaHei UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(enemy.name, screenX, top - 10);
      }
    }

    function drawFirstPersonOverlay(horizon) {
      var centerX = viewportWidth / 2;
      var centerY = viewportHeight / 2;
      ctx.strokeStyle = 'rgba(223, 239, 241, .82)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(centerX - 7, centerY);
      ctx.lineTo(centerX - 2, centerY);
      ctx.moveTo(centerX + 2, centerY);
      ctx.lineTo(centerX + 7, centerY);
      ctx.moveTo(centerX, centerY - 7);
      ctx.lineTo(centerX, centerY - 2);
      ctx.moveTo(centerX, centerY + 2);
      ctx.lineTo(centerX, centerY + 7);
      ctx.stroke();
      ctx.fillStyle = 'rgba(9, 15, 19, .78)';
      ctx.fillRect(0, viewportHeight - 36, viewportWidth, 36);
      ctx.fillStyle = '#d8e6e8';
      ctx.font = '14px system-ui, "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var target = mode === 'village' ? closestInteractionTarget() : null;
      var prompt = target ? 'E · ' + (target.type === 'npc' ? '交谈 ' : '互动 ') + target.name
        : difficulty === 'hard' && mode === 'village' ? 'Q 答题补充知识 · ↑↓移动 · ←→横移 · A/D转向 · W/S俯仰'
          : '↑↓前进/后退 · ←→横移 · A/D转向 · W/S俯仰 · Q答题 · Space攻击';
      ctx.fillText(prompt, centerX, viewportHeight - 18);
      var swinging = swordEffects.some(function (effect) {
        return effect.team === 'player' && performance.now() <
          effect.started + effect.duration;
      });
      drawFirstPersonArms(swinging);
      if (swinging) {
        ctx.strokeStyle = 'rgba(209, 239, 242, .88)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(centerX, viewportHeight + 20, Math.min(130, viewportWidth * .18),
          Math.PI * 1.18, Math.PI * 1.82);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(208, 222, 224, .5)';
      ctx.fillRect(centerX + viewportWidth * .2, viewportHeight - 88, 8, 58);
    }

    function drawFirstPersonArms(swinging) {
      art.drawFirstPersonArms(ctx, viewportWidth, viewportHeight, swinging);
    }

    function draw(frame, raycaster) {
      art = global.FogboundFirstPersonArt;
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
      castRay = raycaster;
      drawFirstPerson();
    }

    return { draw: draw };
  }

  global.FogboundFirstPersonRenderer = { create: createFirstPersonRenderer };
})(window);
