(function (global) {
  'use strict';

  function createFirstPersonRenderer() {
    var ctx, TILE, COLS, ROWS, BASE_FOG_RADIUS, FOG_RADIUS_PER_BOSS;
    var DIRECTIONS, VILLAGE_NPCS, scene, player, enemies, traps, portals, walls, buildings;
    var usedBuildingEffects, villageBlessingClaimed, runner, save, swordEffects, mode;
    var viewportWidth, viewportHeight, pixelRatio, tileScale, difficulty, is3DMode;
    var cameraYaw, cameraPitch, closestInteractionTarget, hasClearedFog, castRay;
    var art;
    var buildingTextures = Object.create(null);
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
        drawBuildingSurface(hit, rayAngle, wallTop, wallHeight, column * columnWidth, columnWidth);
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
    function buildingTexture(building, span) {
      var style = building.style || 'village';
      var colors = {
        clocktower: ['#354a52', '#7c7964', '#d2bd86'],
        hall: ['#49443b', '#a28b64', '#e1c98f'],
        temple: ['#513b3d', '#a66f57', '#d4a875'],
        market: ['#5b3b38', '#bb8060', '#e5c27e'],
        school: ['#354b4a', '#8eaa9d', '#d6c68f'],
        village: ['#35484b', '#8a755e', '#d1b47b'],
        ruin: ['#383238', '#80605b', '#b99472']
      }[style] || ['#35484b', '#8a755e', '#d1b47b'];
      var key = [building.x, building.y, building.width, building.height, style, building.name, span].join(':');
      if (buildingTextures[key]) return buildingTextures[key];
      var texture = document.createElement('canvas');
      texture.width = Math.max(160, span * 160);
      texture.height = 160;
      var face = texture.getContext('2d');
      if (!face) return null;
      var width = texture.width;
      var height = texture.height;
      var center = width / 2;
      var wall = face.createLinearGradient(0, 0, width, height);
      wall.addColorStop(0, colors[0]);
      wall.addColorStop(.48, art.shadeColor(colors[0], 1.2));
      wall.addColorStop(1, art.shadeColor(colors[0], .64));
      face.fillStyle = wall;
      face.fillRect(0, 0, width, height);
      face.strokeStyle = 'rgba(220, 213, 190, .18)';
      face.lineWidth = 2;
      for (var course = 1; course < 7; course++) {
        face.beginPath();
        face.moveTo(0, course * height / 7);
        face.lineTo(width, course * height / 7);
        face.stroke();
      }
      var pier = face.createLinearGradient(0, 0, 18, 0);
      pier.addColorStop(0, art.shadeColor(colors[1], .58));
      pier.addColorStop(.24, colors[1]);
      pier.addColorStop(.72, art.shadeColor(colors[1], 1.28));
      pier.addColorStop(1, art.shadeColor(colors[1], .68));
      face.fillStyle = pier;
      for (var column = 0; column <= span; column++) {
        var columnX = column * 160;
        face.fillRect(columnX + 8, 29, 9, 118);
        face.fillStyle = 'rgba(240, 218, 172, .3)';
        face.fillRect(columnX + 9, 31, 2, 114);
        face.fillStyle = pier;
        face.fillRect(columnX + 4, 27, 17, 5);
        face.fillRect(columnX + 4, 144, 17, 5);
      }
      face.fillStyle = colors[1];
      face.strokeStyle = 'rgba(18, 19, 20, .82)';
      face.lineWidth = 4;
      face.beginPath();
      if (style === 'temple' || style === 'village' || style === 'market') {
        face.moveTo(-8, 45);
        face.lineTo(width * .08, 12);
        face.lineTo(center, 20);
        face.lineTo(width * .92, 12);
        face.lineTo(width + 8, 45);
        face.lineTo(width * .89, 39);
        face.lineTo(center, 29);
        face.lineTo(width * .11, 39);
      } else if (style === 'ruin') {
        face.moveTo(0, 45);
        face.lineTo(width * .18, 31);
        face.lineTo(width * .32, 45);
        face.lineTo(width * .49, 25);
        face.lineTo(width * .68, 43);
        face.lineTo(width * .82, 30);
        face.lineTo(width, 45);
      } else {
        face.moveTo(width * .06, 45);
        face.lineTo(center, 9);
        face.lineTo(width * .94, 45);
      }
      face.closePath();
      face.fill();
      face.stroke();
      face.fillStyle = colors[2];
      face.fillRect(0, 43, width, 4);
      if (style === 'clocktower') {
        face.fillStyle = '#d1bc88';
        face.beginPath();
        face.arc(center, 75, 20, 0, Math.PI * 2);
        face.fill();
        face.strokeStyle = '#3a3933';
        face.lineWidth = 3;
        face.beginPath();
        face.arc(center, 75, 15, 0, Math.PI * 2);
        face.moveTo(center, 75);
        face.lineTo(center, 64);
        face.moveTo(center, 75);
        face.lineTo(center + 10, 81);
        face.stroke();
      } else if (style === 'market') {
        face.fillStyle = '#a86c55';
        face.fillRect(width * .16, 68, width * .68, 18);
        for (var stripe = 0; stripe < 5; stripe++) {
          face.fillStyle = stripe % 2 ? '#dfc18d' : '#9b5b4f';
          face.fillRect(width * (.16 + stripe * .136), 68, width * .068, 18);
        }
      } else if (style === 'ruin') {
        face.strokeStyle = 'rgba(224, 157, 125, .72)';
        face.lineWidth = 3;
        face.beginPath();
        face.moveTo(center - 18, 64);
        face.lineTo(center - 8, 83);
        face.lineTo(center - 21, 105);
        face.lineTo(center - 9, 132);
        face.moveTo(center + 17, 61);
        face.lineTo(center + 5, 82);
        face.lineTo(center + 21, 101);
        face.stroke();
      } else {
        for (var window = 0; window < 2; window++) {
          var windowX = width * (window ? .68 : .22);
          face.fillStyle = '#111c21';
          face.fillRect(windowX - 3, 64, 29, 37);
          face.fillStyle = style === 'temple' || style === 'hall'
            ? 'rgba(214, 162, 92, .85)' : 'rgba(71, 123, 136, .9)';
          face.fillRect(windowX, 67, 23, 31);
          face.strokeStyle = 'rgba(220, 206, 164, .8)';
          face.lineWidth = 2;
          face.strokeRect(windowX, 67, 23, 31);
          face.fillStyle = colors[1];
          face.fillRect(windowX - 4, 99, 31, 5);
          face.beginPath();
          face.moveTo(windowX + 11, 67);
          face.lineTo(windowX + 11, 98);
          face.stroke();
        }
      }
      var doorWidth = style === 'temple' || style === 'hall' ? 42 : 32;
      var door = face.createLinearGradient(center - doorWidth / 2, 0, center + doorWidth / 2, 0);
      door.addColorStop(0, '#0c1215');
      door.addColorStop(.22, '#342d26');
      door.addColorStop(.78, '#241f1c');
      door.addColorStop(1, '#0c1215');
      face.fillStyle = door;
      face.strokeStyle = colors[2];
      face.lineWidth = 3;
      face.beginPath();
      face.moveTo(center - doorWidth / 2, 151);
      face.lineTo(center - doorWidth / 2, 119);
      face.quadraticCurveTo(center, 101, center + doorWidth / 2, 119);
      face.lineTo(center + doorWidth / 2, 151);
      face.closePath();
      face.fill();
      face.stroke();
      if (building.name) {
        var plaqueWidth = Math.min(width * .8, Math.max(74, building.name.length * 22 + 28));
        face.fillStyle = 'rgba(14, 21, 24, .94)';
        face.fillRect(center - plaqueWidth / 2, 48, plaqueWidth, 23);
        face.strokeStyle = colors[2];
        face.lineWidth = 2;
        face.strokeRect(center - plaqueWidth / 2, 48, plaqueWidth, 23);
        face.fillStyle = '#f0dfb8';
        face.font = 'bold 16px system-ui, "Microsoft YaHei UI", sans-serif';
        face.textAlign = 'center';
        face.textBaseline = 'middle';
        face.fillText(building.name, center, 60);
      }
      buildingTextures[key] = texture;
      return texture;
    }
    function buildingFacadeSide(building) {
      var sides = [
        { axis: 1, near: true, x: building.x, y: building.y - 1,
          width: building.width, height: 1 },
        { axis: 1, near: false, x: building.x, y: building.y + building.height,
          width: building.width, height: 1 },
        { axis: 0, near: true, x: building.x - 1, y: building.y,
          width: 1, height: building.height },
        { axis: 0, near: false, x: building.x + building.width, y: building.y,
          width: 1, height: building.height }
      ];
      for (var side = 0; side < sides.length; side++) {
        var candidate = sides[side];
        var exposed = true;
        for (var offset = 0; offset < (candidate.axis ? candidate.width : candidate.height); offset++) {
          var x = candidate.x + (candidate.axis ? offset : 0);
          var y = candidate.y + (candidate.axis ? 0 : offset);
          if (walls.has(x + ',' + y)) {
            exposed = false;
            break;
          }
        }
        if (exposed) return candidate;
      }
      return null;
    }

    function drawBuildingSurface(hit, rayAngle, wallTop, wallHeight, screenX, columnWidth) {
      if (!hit.building) return;
      var side = buildingFacadeSide(hit.building);
      if (!side || hit.side !== side.axis) return;
      if (side.axis === 1 && hit.y !== (side.near
        ? hit.building.y : hit.building.y + hit.building.height - 1)) return;
      if (side.axis === 0 && hit.x !== (side.near
        ? hit.building.x : hit.building.x + hit.building.width - 1)) return;
      var span = side.axis ? hit.building.width : hit.building.height;
      var texture = buildingTexture(hit.building, span);
      if (!texture) return;
      var worldX = player.x + .5 + Math.cos(rayAngle) * hit.distance;
      var worldY = player.y + .5 + Math.sin(rayAngle) * hit.distance;
      var alongWall = side.axis ? worldX - hit.building.x : worldY - hit.building.y;
      var sourceX = Math.max(0, Math.min(texture.width - 1,
        Math.floor(alongWall / span * texture.width)));
      if ((side.axis ? -Math.sin(cameraYaw) : Math.cos(cameraYaw)) < 0) sourceX = texture.width - 1 - sourceX;
      ctx.drawImage(texture, sourceX, 0, 1, texture.height,
        screenX, wallTop, columnWidth + .5, wallHeight);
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
      var now = performance.now();
      var swingEffect = swordEffects.filter(function (effect) {
        return effect.team === 'player' && now >= effect.started &&
          now < effect.started + effect.duration;
      })[0];
      var swingProgress = swingEffect ? (now - swingEffect.started) / swingEffect.duration : 0;
      var swinging = Boolean(swingEffect);
      drawFirstPersonArms(swinging, swingProgress);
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

    function drawFirstPersonArms(swinging, swingProgress) {
      art.drawFirstPersonArms(ctx, viewportWidth, viewportHeight, swinging, swingProgress);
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
