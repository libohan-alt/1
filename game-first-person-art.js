(function (global) {
  'use strict';

  // Art helpers and first-person character/arm drawing, moved verbatim from
  // game-first-person.js. The context and viewport are explicit parameters so
  // the renderer keeps camera, ray casting and z-buffer orchestration.

    function shadeColor(hex, amount) {
      var value = parseInt(hex.slice(1), 16);
      var red = Math.min(255, Math.round(((value >> 16) & 255) * amount));
      var green = Math.min(255, Math.round(((value >> 8) & 255) * amount));
      var blue = Math.min(255, Math.round((value & 255) * amount));
      return 'rgb(' + red + ',' + green + ',' + blue + ')';
    }

    function firstPersonAccent(actor, isMinion) {
      if (isMinion) return '#d9916c';
      return {
        mentor: '#d8b26e',
        c1: '#c6d6d5',
        c2: '#d4bd87',
        c3: '#c9badb'
      }[actor.topicId || actor.id] || '#c5d5d7';
    }

    function drawCharacterInsignia(ctx, actor, item, centerX, headY, headRadius,
      shoulderY, shoulderWidth, width, height, accent) {
      var id = actor.topicId || actor.id;
      ctx.strokeStyle = item.kind === 'boss' ? accent : '#d8bd83';
      ctx.fillStyle = item.kind === 'boss' ? accent : 'rgba(16, 25, 30, .72)';
      ctx.lineWidth = Math.max(1, width * .025);
      if (item.kind === 'boss' && id === 'c1') {
        ctx.beginPath();
        ctx.moveTo(centerX - headRadius * .55, headY - headRadius * .45);
        ctx.lineTo(centerX - headRadius, headY - headRadius * 1.4);
        ctx.lineTo(centerX - headRadius * .12, headY - headRadius);
        ctx.lineTo(centerX, headY - headRadius * 1.6);
        ctx.lineTo(centerX + headRadius * .12, headY - headRadius);
        ctx.lineTo(centerX + headRadius, headY - headRadius * 1.4);
        ctx.lineTo(centerX + headRadius * .55, headY - headRadius * .45);
        ctx.stroke();
      } else if (item.kind === 'boss' && id === 'c2') {
        ctx.beginPath();
        ctx.ellipse(centerX, headY - headRadius * .25, headRadius * 1.4,
          headRadius * .62, 0, 0, Math.PI * 2);
        ctx.stroke();
        for (var tick = 0; tick < 8; tick++) {
          var angle = tick * Math.PI / 4;
          ctx.beginPath();
          ctx.arc(centerX + Math.cos(angle) * headRadius * 1.4,
            headY - headRadius * .25 + Math.sin(angle) * headRadius * .62,
            Math.max(1, headRadius * .07), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (item.kind === 'boss') {
        ctx.beginPath();
        ctx.moveTo(centerX - shoulderWidth * 1.16, shoulderY);
        ctx.quadraticCurveTo(centerX - width * .7, headY - headRadius * .35,
          centerX - headRadius * .2, headY - headRadius);
        ctx.moveTo(centerX + shoulderWidth * 1.16, shoulderY);
        ctx.quadraticCurveTo(centerX + width * .7, headY - headRadius * .35,
          centerX + headRadius * .2, headY - headRadius);
        ctx.stroke();
      } else if (id === 'mentor') {
        var lanternX = centerX + shoulderWidth * .66;
        ctx.beginPath();
        ctx.moveTo(lanternX, shoulderY);
        ctx.lineTo(lanternX, shoulderY + height * .35);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(lanternX, shoulderY + height * .4, headRadius * .2,
          headRadius * .28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (id === 'c1' || id === 'c2') {
        ctx.beginPath();
        ctx.arc(centerX, shoulderY + height * .2, width * .065, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(centerX, shoulderY + height * .14);
        ctx.lineTo(centerX + (id === 'c1' ? 0 : width * .04), shoulderY + height * .2);
        ctx.lineTo(centerX, shoulderY + height * .26);
        ctx.lineTo(centerX - (id === 'c1' ? 0 : width * .04), shoulderY + height * .2);
        ctx.closePath();
        ctx.stroke();
      }
    }

    function drawFirstPersonPerson(ctx, item, centerX, top, baseY, width, height, distance) {
      var actor = item.actor;
      var isBoss = item.kind === 'boss';
      var isMinion = item.kind === 'minion';
      var actorId = actor.topicId || actor.id;
      var primary = actor.color || '#9babb0';
      var shadow = shadeColor(primary, .48);
      var highlight = shadeColor(primary, 1.35);
      var bossAccents = { c1: '#e5a56d', c2: '#e3d19c', c3: '#8fd0d2' };
      var accent = isBoss ? bossAccents[actorId] || '#d9c18b' : firstPersonAccent(actor, isMinion);
      var headY = top + height * .2;
      var headRadius = height * (isBoss ? .105 : .095);
      var shoulderY = top + height * .34;
      var waistY = top + height * .69;
      var footY = baseY - height * .015;
      var shoulderWidth = width * (isBoss ? .47 : .39);
      var robeGradient = ctx.createLinearGradient(centerX - width / 2, 0,
        centerX + width / 2, 0);
      robeGradient.addColorStop(0, shadow);
      robeGradient.addColorStop(.2, primary);
      robeGradient.addColorStop(.43, highlight);
      robeGradient.addColorStop(.5, shadeColor(primary, 1.18));
      robeGradient.addColorStop(.72, primary);
      robeGradient.addColorStop(1, shadow);
      var trim = shadeColor(accent, .78);
      var skinGradient = ctx.createLinearGradient(centerX - headRadius, 0,
        centerX + headRadius, 0);
      skinGradient.addColorStop(0, '#9d6d59');
      skinGradient.addColorStop(.42, '#e1b696');
      skinGradient.addColorStop(1, '#b77f68');

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      var now = performance.now();
      var attack = actor.attackEffect;
      var attacking = attack && now >= attack.started && now < attack.started + attack.duration;
      var hit = actor.hitEffect;
      var hitProgress = hit ? (now - hit.started) / hit.duration : 1;
      if (attacking) {
        var attackProgress = (now - attack.started) / attack.duration;
        ctx.translate(centerX, baseY);
        ctx.rotate(Math.sin(attackProgress * Math.PI) * -.12);
        ctx.translate(-centerX, -baseY);
      }
      if (hit && hitProgress >= 0 && hitProgress < 1) {
        var flash = 1 - hitProgress;
        var impact = ctx.createRadialGradient(centerX, top + height * .48, 1,
          centerX, top + height * .48, width * 1.2);
        impact.addColorStop(0, 'rgba(255, 234, 195, ' + (.42 * flash) + ')');
        impact.addColorStop(1, 'rgba(255, 137, 108, 0)');
        ctx.fillStyle = impact;
        ctx.beginPath();
        ctx.ellipse(centerX, top + height * .48, width * 1.2, height * .54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(centerX + Math.sin(hitProgress * 38) * width * .045, baseY);
        ctx.scale(1 - flash * .035, 1 + flash * .025);
        ctx.translate(-centerX, -baseY);
      }

      ctx.fillStyle = 'rgba(0, 0, 0, .38)';
      ctx.beginPath();
      ctx.ellipse(centerX, footY, width * .43, height * .055, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isBoss) {
        var aura = ctx.createRadialGradient(centerX, top + height * .46, 1,
          centerX, top + height * .46, width * .9);
        aura.addColorStop(0, 'rgba(226, 190, 143, .25)');
        aura.addColorStop(1, 'rgba(226, 190, 143, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.ellipse(centerX, top + height * .48, width * .9, height * .58, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = shadow;
      ctx.lineWidth = Math.max(2, width * .095);
      ctx.beginPath();
      ctx.moveTo(centerX - shoulderWidth * .72, shoulderY + height * .04);
      ctx.lineTo(centerX - width * .25, waistY);
      ctx.moveTo(centerX + shoulderWidth * .72, shoulderY + height * .04);
      ctx.lineTo(centerX + width * .25, waistY);
      ctx.stroke();
      ctx.lineWidth = Math.max(2, width * .07);
      ctx.strokeStyle = primary;
      ctx.beginPath();
      ctx.moveTo(centerX - shoulderWidth * .74, shoulderY + height * .055);
      ctx.lineTo(centerX - width * .25, waistY - height * .02);
      ctx.moveTo(centerX + shoulderWidth * .74, shoulderY + height * .055);
      ctx.lineTo(centerX + width * .25, waistY - height * .02);
      ctx.stroke();
      ctx.fillStyle = isBoss ? '#252a33' : '#332d2a';
      ctx.beginPath();
      ctx.moveTo(centerX - width * .23, waistY);
      ctx.lineTo(centerX - width * .12, footY);
      ctx.lineTo(centerX - width * .02, footY);
      ctx.lineTo(centerX - width * .04, waistY);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(centerX + width * .04, waistY);
      ctx.lineTo(centerX + width * .02, footY);
      ctx.lineTo(centerX + width * .14, footY);
      ctx.lineTo(centerX + width * .23, waistY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#171d22';
      ctx.beginPath();
      ctx.ellipse(centerX - width * .11, footY, width * .12, height * .035, -.08, 0, Math.PI * 2);
      ctx.ellipse(centerX + width * .1, footY, width * .12, height * .035, .08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = robeGradient;
      ctx.strokeStyle = 'rgba(12, 19, 24, .72)';
      ctx.lineWidth = Math.max(1.5, width * .025);
      ctx.beginPath();
      ctx.moveTo(centerX - shoulderWidth, shoulderY);
      ctx.quadraticCurveTo(centerX, shoulderY - height * .07, centerX + shoulderWidth, shoulderY);
      ctx.lineTo(centerX + width * .34, waistY);
      ctx.quadraticCurveTo(centerX, footY - height * .02, centerX - width * .34, waistY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = shadeColor(primary, .72);
      ctx.beginPath();
      ctx.moveTo(centerX - shoulderWidth * .88, shoulderY + height * .015);
      ctx.lineTo(centerX - shoulderWidth * .54, shoulderY - height * .025);
      ctx.lineTo(centerX - width * .23, waistY - height * .025);
      ctx.lineTo(centerX - width * .32, waistY + height * .035);
      ctx.closePath();
      ctx.moveTo(centerX + shoulderWidth * .88, shoulderY + height * .015);
      ctx.lineTo(centerX + shoulderWidth * .54, shoulderY - height * .025);
      ctx.lineTo(centerX + width * .23, waistY - height * .025);
      ctx.lineTo(centerX + width * .32, waistY + height * .035);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = highlight;
      ctx.lineWidth = Math.max(1, width * .025);
      ctx.beginPath();
      ctx.moveTo(centerX, shoulderY + height * .03);
      ctx.lineTo(centerX, footY - height * .1);
      ctx.moveTo(centerX - width * .2, shoulderY + height * .14);
      ctx.lineTo(centerX - width * .27, waistY - height * .02);
      ctx.moveTo(centerX + width * .2, shoulderY + height * .14);
      ctx.lineTo(centerX + width * .27, waistY - height * .02);
      ctx.moveTo(centerX - width * .23, waistY);
      ctx.quadraticCurveTo(centerX, waistY + height * .035, centerX + width * .23, waistY);
      ctx.stroke();
      ctx.fillStyle = shadeColor(accent, .62);
      ctx.beginPath();
      ctx.moveTo(centerX - width * .25, waistY - height * .035);
      ctx.quadraticCurveTo(centerX, waistY + height * .015, centerX + width * .25, waistY - height * .035);
      ctx.lineTo(centerX + width * .25, waistY + height * .045);
      ctx.quadraticCurveTo(centerX, waistY + height * .095, centerX - width * .25, waistY + height * .045);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trim;
      ctx.lineWidth = Math.max(1, width * .018);
      ctx.beginPath();
      ctx.moveTo(centerX - width * .25, waistY - height * .025);
      ctx.quadraticCurveTo(centerX, waistY + height * .025, centerX + width * .25, waistY - height * .025);
      ctx.moveTo(centerX - width * .25, waistY + height * .04);
      ctx.quadraticCurveTo(centerX, waistY + height * .09, centerX + width * .25, waistY + height * .04);
      ctx.stroke();
      ctx.fillStyle = '#d1b47b';
      ctx.strokeStyle = 'rgba(42, 34, 27, .7)';
      ctx.lineWidth = Math.max(1, width * .018);
      ctx.beginPath();
      ctx.moveTo(centerX, waistY + height * .005);
      ctx.lineTo(centerX + width * .055, waistY + height * .045);
      ctx.lineTo(centerX, waistY + height * .085);
      ctx.lineTo(centerX - width * .055, waistY + height * .045);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(centerX, shoulderY + height * .1);
      ctx.lineTo(centerX + width * .075, shoulderY + height * .17);
      ctx.lineTo(centerX, shoulderY + height * .26);
      ctx.lineTo(centerX - width * .075, shoulderY + height * .17);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 242, 207, .62)';
      ctx.lineWidth = Math.max(1, width * .012);
      ctx.stroke();
      ctx.fillStyle = 'rgba(236, 224, 190, .32)';
      ctx.beginPath();
      ctx.arc(centerX, shoulderY + height * .17, Math.max(1, width * .025), 0, Math.PI * 2);
      ctx.fill();
      if (isBoss) {
        ctx.fillStyle = shadeColor(primary, .72);
        ctx.beginPath();
        ctx.moveTo(centerX - shoulderWidth * 1.12, shoulderY + height * .04);
        ctx.lineTo(centerX - shoulderWidth * .56, shoulderY - height * .075);
        ctx.lineTo(centerX - shoulderWidth * .12, shoulderY + height * .11);
        ctx.lineTo(centerX - shoulderWidth * .54, shoulderY + height * .2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(centerX + shoulderWidth * 1.12, shoulderY + height * .04);
        ctx.lineTo(centerX + shoulderWidth * .56, shoulderY - height * .075);
        ctx.lineTo(centerX + shoulderWidth * .12, shoulderY + height * .11);
        ctx.lineTo(centerX + shoulderWidth * .54, shoulderY + height * .2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#d1a183';
      ctx.fillRect(centerX - headRadius * .43, headY + headRadius * .58,
        headRadius * .86, headRadius * .72);
      ctx.fillStyle = skinGradient;
      ctx.beginPath();
      ctx.ellipse(centerX, headY, headRadius * .82, headRadius, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(44, 34, 32, .75)';
      ctx.lineWidth = Math.max(1, width * .018);
      ctx.stroke();
      ctx.fillStyle = isBoss ? shadeColor(primary, .42) : '#42322e';
      ctx.beginPath();
      ctx.arc(centerX, headY - headRadius * .2, headRadius * .88, Math.PI, Math.PI * 2);
      ctx.lineTo(centerX + headRadius * .76, headY + headRadius * .12);
      ctx.quadraticCurveTo(centerX, headY - headRadius * .02, centerX - headRadius * .78, headY + headRadius * .17);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = isBoss ? '#ffd994' : '#342e2b';
      ctx.beginPath();
      ctx.arc(centerX - headRadius * .29, headY + headRadius * .1,
        Math.max(1, headRadius * .085), 0, Math.PI * 2);
      ctx.arc(centerX + headRadius * .29, headY + headRadius * .1,
        Math.max(1, headRadius * .085), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(87, 54, 46, .72)';
      ctx.lineWidth = Math.max(1, headRadius * .055);
      ctx.beginPath();
      ctx.moveTo(centerX - headRadius * .2, headY + headRadius * .48);
      ctx.quadraticCurveTo(centerX, headY + headRadius * .58, centerX + headRadius * .2, headY + headRadius * .48);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 226, 198, .55)';
      ctx.beginPath();
      ctx.ellipse(centerX - headRadius * .3, headY - headRadius * .14,
        headRadius * .15, headRadius * .34, -.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(111, 66, 54, .42)';
      ctx.beginPath();
      ctx.ellipse(centerX - headRadius * .48, headY + headRadius * .26,
        headRadius * .11, headRadius * .19, -.3, 0, Math.PI * 2);
      ctx.ellipse(centerX + headRadius * .48, headY + headRadius * .26,
        headRadius * .11, headRadius * .19, .3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isBoss ? accent : 'rgba(239, 218, 183, .8)';
      ctx.lineWidth = Math.max(1, headRadius * .1);
      ctx.beginPath();
      ctx.moveTo(centerX - headRadius * .64, headY - headRadius * .14);
      ctx.quadraticCurveTo(centerX, headY - headRadius * .42, centerX + headRadius * .64, headY - headRadius * .14);
      ctx.stroke();
      if (!isBoss && item.kind === 'npc' && actorId === 'c3') {
        ctx.strokeStyle = highlight;
        ctx.lineWidth = Math.max(2, width * .055);
        ctx.beginPath();
        ctx.moveTo(centerX - headRadius * .8, headY - headRadius * .4);
        ctx.quadraticCurveTo(centerX - headRadius * 1.45, headY + headRadius * .65,
          centerX - headRadius * .88, waistY);
        ctx.moveTo(centerX + headRadius * .8, headY - headRadius * .4);
        ctx.quadraticCurveTo(centerX + headRadius * 1.45, headY + headRadius * .65,
          centerX + headRadius * .88, waistY);
        ctx.stroke();
      }
      drawCharacterInsignia(ctx, actor, item, centerX, headY, headRadius,
        shoulderY, shoulderWidth, width, height, accent);

      if (isMinion) {
        ctx.fillStyle = 'rgba(226, 126, 91, .9)';
        ctx.beginPath();
        ctx.arc(centerX - headRadius * .28, headY + headRadius * .08, headRadius * .16, 0, Math.PI * 2);
        ctx.arc(centerX + headRadius * .28, headY + headRadius * .08, headRadius * .16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 184, 132, .72)';
        ctx.lineWidth = Math.max(1, headRadius * .07);
        ctx.beginPath();
        ctx.moveTo(centerX - headRadius * .53, headY - headRadius * .48);
        ctx.lineTo(centerX - headRadius * .84, headY - headRadius * 1.05);
        ctx.moveTo(centerX + headRadius * .53, headY - headRadius * .48);
        ctx.lineTo(centerX + headRadius * .84, headY - headRadius * 1.05);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawFirstPersonArms(ctx, viewportWidth, viewportHeight, swinging, swingProgress) {
      var scale = Math.max(.72, Math.min(1.25, viewportWidth / 900));
      var handX = viewportWidth * .72;
      var handY = viewportHeight - 74;
      var swing = swinging ? Math.sin(Math.max(0, Math.min(1, swingProgress)) * Math.PI) : 0;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      ctx.fillStyle = '#263843';
      ctx.strokeStyle = '#10191f';
      ctx.lineWidth = 3 * scale;
      ctx.beginPath();
      ctx.moveTo(handX - 18 * scale, viewportHeight + 8);
      ctx.lineTo(handX + 80 * scale, viewportHeight + 8);
      ctx.lineTo(handX + 22 * scale, handY - 5 * scale);
      ctx.lineTo(handX - 15 * scale, handY + 2 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      var sleeve = ctx.createLinearGradient(handX - 18 * scale, handY,
        handX + 52 * scale, handY + 45 * scale);
      sleeve.addColorStop(0, '#506a72');
      sleeve.addColorStop(.48, '#344c56');
      sleeve.addColorStop(1, '#1b2931');
      ctx.fillStyle = sleeve;
      ctx.beginPath();
      ctx.moveTo(handX - 18 * scale, viewportHeight + 8);
      ctx.lineTo(handX + 77 * scale, viewportHeight + 8);
      ctx.lineTo(handX + 27 * scale, handY - 5 * scale);
      ctx.lineTo(handX - 9 * scale, handY + 5 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(174, 202, 202, .45)';
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(handX - 13 * scale, handY + 2 * scale);
      ctx.lineTo(handX + 24 * scale, handY - 7 * scale);
      ctx.stroke();

      var glove = ctx.createLinearGradient(handX - 28 * scale, handY,
        handX + 22 * scale, handY + 35 * scale);
      glove.addColorStop(0, '#e0b08b');
      glove.addColorStop(.55, '#bd896b');
      glove.addColorStop(1, '#875e51');
      ctx.fillStyle = glove;
      ctx.beginPath();
      ctx.moveTo(handX - 28 * scale, handY + 16 * scale);
      ctx.lineTo(handX + 8 * scale, handY + 5 * scale);
      ctx.lineTo(handX + 22 * scale, handY + 23 * scale);
      ctx.lineTo(handX - 10 * scale, handY + 39 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(handX + (16 - 18 * swing) * scale, handY + (13 - 9 * swing) * scale);
      ctx.rotate(-.28 - .95 * swing);
      ctx.fillStyle = '#6e4b3b';
      ctx.fillRect(-5 * scale, -7 * scale, 10 * scale, 29 * scale);
      ctx.strokeStyle = 'rgba(218, 188, 145, .72)';
      ctx.lineWidth = 1.5 * scale;
      for (var wrap = 0; wrap < 4; wrap++) {
        ctx.beginPath();
        ctx.moveTo(-4 * scale, wrap * 6 * scale);
        ctx.lineTo(4 * scale, (wrap - .7) * 6 * scale);
        ctx.stroke();
      }
      ctx.fillStyle = '#c2a16e';
      ctx.beginPath();
      ctx.moveTo(-17 * scale, 15 * scale);
      ctx.quadraticCurveTo(0, 10 * scale, 17 * scale, 15 * scale);
      ctx.lineTo(15 * scale, 20 * scale);
      ctx.quadraticCurveTo(0, 16 * scale, -15 * scale, 20 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d7e2df';
      var blade = ctx.createLinearGradient(-5 * scale, 0, 5 * scale, 0);
      blade.addColorStop(0, '#70888d');
      blade.addColorStop(.38, '#e2eeee');
      blade.addColorStop(.6, '#aebfc0');
      blade.addColorStop(1, '#71868b');
      ctx.fillStyle = blade;
      ctx.strokeStyle = '#e0eaeb';
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.moveTo(-4 * scale, -5 * scale);
      ctx.lineTo(0, -66 * scale);
      ctx.lineTo(4 * scale, -5 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, .86)';
      ctx.lineWidth = 1 * scale;
      ctx.beginPath();
      ctx.moveTo(-1 * scale, -10 * scale);
      ctx.lineTo(0, -57 * scale);
      ctx.stroke();
      ctx.fillStyle = '#d9c18b';
      ctx.beginPath();
      ctx.arc(0, 23 * scale, 5 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#d1a084';
      ctx.beginPath();
      ctx.ellipse(handX + 14 * scale, handY + 14 * scale,
        10 * scale, 8 * scale, -.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

  global.FogboundFirstPersonArt = {
    shadeColor: shadeColor,
    firstPersonAccent: firstPersonAccent,
    drawFirstPersonPerson: drawFirstPersonPerson,
    drawFirstPersonArms: drawFirstPersonArms
  };
})(window);
