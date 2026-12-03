(function (global) {
  'use strict';

  function drawBuildingEffects(ctx, TILE, buildings, usedBuildingEffects, villageBlessingClaimed) {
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

  function drawFloor(ctx, scene, COLS, ROWS, TILE) {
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

  function drawWalls(ctx, scene, walls, TILE) {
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

  function drawTrap(ctx, TILE, trap) {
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

  function drawPortal(ctx, TILE, portal) {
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

  function drawNpc(ctx, TILE, tileScale, npc) {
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

  function drawRunner(ctx, TILE, tileScale, runner) {
    drawNpc(ctx, TILE, tileScale, {
      x: runner.x,
      y: runner.y,
      name: '赶来的村民',
      color: '#c18e68'
    });
  }

  function drawEnemy(ctx, TILE, tileScale, enemy) {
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

  function drawSwordEffect(ctx, TILE, DIRECTIONS, effect, now) {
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

  function drawPlayer(ctx, TILE, DIRECTIONS, player) {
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

  function castRay(player, COLS, ROWS, walls, buildings, angle) {
    var rayX = Math.cos(angle);
    var rayY = Math.sin(angle);
    var mapX = Math.floor(player.x + .5);
    var mapY = Math.floor(player.y + .5);
    var deltaX = rayX === 0 ? Infinity : Math.abs(1 / rayX);
    var deltaY = rayY === 0 ? Infinity : Math.abs(1 / rayY);
    var stepX = rayX < 0 ? -1 : 1;
    var stepY = rayY < 0 ? -1 : 1;
    var sideX = rayX < 0
      ? (player.x + .5 - mapX) * deltaX
      : (mapX + 1 - (player.x + .5)) * deltaX;
    var sideY = rayY < 0
      ? (player.y + .5 - mapY) * deltaY
      : (mapY + 1 - (player.y + .5)) * deltaY;
    var side = 0;
    var distance = 0;
    var building = null;
    for (var step = 0; step < 64; step++) {
      if (sideX < sideY) {
        distance = sideX;
        sideX += deltaX;
        mapX += stepX;
        side = 0;
      } else {
        distance = sideY;
        sideY += deltaY;
        mapY += stepY;
        side = 1;
      }
      if (mapX < 0 || mapY < 0 || mapX >= COLS || mapY >= ROWS ||
          walls.has(mapX + ',' + mapY)) {
        building = buildings.filter(function (item) {
          return mapX >= item.x && mapX < item.x + item.width &&
            mapY >= item.y && mapY < item.y + item.height;
        })[0] || null;
        return {
          distance: Math.max(.05, distance),
          side: side,
          x: mapX,
          y: mapY,
          building: building
        };
      }
    }
    return { distance: 64, side: side, x: mapX, y: mapY, building: null };
  }

  global.FogboundRendererPaint = {
    drawBuildingEffects: drawBuildingEffects,
    drawFloor: drawFloor,
    drawWalls: drawWalls,
    drawTrap: drawTrap,
    drawPortal: drawPortal,
    drawNpc: drawNpc,
    drawRunner: drawRunner,
    drawEnemy: drawEnemy,
    drawSwordEffect: drawSwordEffect,
    drawPlayer: drawPlayer,
    castRay: castRay
  };
})(window);
