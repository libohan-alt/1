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
      }[actor.id] || '#c5d5d7';
    }

    function drawFirstPersonPerson(ctx, item, centerX, top, baseY, width, height, distance) {
      var actor = item.actor;
      var isBoss = item.kind === 'boss';
      var isMinion = item.kind === 'minion';
      var primary = actor.color || '#9babb0';
      var shadow = shadeColor(primary, .48);
      var highlight = shadeColor(primary, 1.35);
      var accent = isBoss ? '#d9c18b' : firstPersonAccent(actor, isMinion);
      var headY = top + height * .2;
      var headRadius = height * (isBoss ? .105 : .095);
      var shoulderY = top + height * .34;
      var waistY = top + height * .69;
      var footY = baseY - height * .015;
      var shoulderWidth = width * (isBoss ? .47 : .39);
      var robeGradient = ctx.createLinearGradient(centerX - width / 2, 0,
        centerX + width / 2, 0);
      robeGradient.addColorStop(0, shadow);
      robeGradient.addColorStop(.26, primary);
      robeGradient.addColorStop(.52, highlight);
      robeGradient.addColorStop(.78, primary);
      robeGradient.addColorStop(1, shadow);

      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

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

      ctx.strokeStyle = highlight;
      ctx.lineWidth = Math.max(1, width * .025);
      ctx.beginPath();
      ctx.moveTo(centerX, shoulderY + height * .03);
      ctx.lineTo(centerX, footY - height * .1);
      ctx.moveTo(centerX - width * .23, waistY);
      ctx.quadraticCurveTo(centerX, waistY + height * .035, centerX + width * .23, waistY);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(centerX, shoulderY + height * .1);
      ctx.lineTo(centerX + width * .055, shoulderY + height * .16);
      ctx.lineTo(centerX, shoulderY + height * .22);
      ctx.lineTo(centerX - width * .055, shoulderY + height * .16);
      ctx.closePath();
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
      ctx.fillRect(centerX - headRadius * .43, headY + headRadius * .62,
        headRadius * .86, headRadius * .72);
      ctx.fillStyle = '#d4a687';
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

      if (isBoss) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.max(2, width * .04);
        ctx.beginPath();
        ctx.moveTo(centerX - headRadius * .55, headY - headRadius * .65);
        ctx.lineTo(centerX - headRadius * .92, headY - headRadius * 1.48);
        ctx.lineTo(centerX - headRadius * .08, headY - headRadius * .93);
        ctx.moveTo(centerX + headRadius * .55, headY - headRadius * .65);
        ctx.lineTo(centerX + headRadius * .92, headY - headRadius * 1.48);
        ctx.lineTo(centerX + headRadius * .08, headY - headRadius * .93);
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(centerX, headY - headRadius * .78, headRadius * .16, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.kind === 'npc' && actor.id === 'c3') {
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

      if (isMinion) {
        ctx.fillStyle = 'rgba(226, 126, 91, .9)';
        ctx.beginPath();
        ctx.arc(centerX - headRadius * .28, headY + headRadius * .08, headRadius * .16, 0, Math.PI * 2);
        ctx.arc(centerX + headRadius * .28, headY + headRadius * .08, headRadius * .16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawFirstPersonArms(ctx, viewportWidth, viewportHeight, swinging) {
      var scale = Math.max(.72, Math.min(1.25, viewportWidth / 900));
      var handX = viewportWidth * .72;
      var handY = viewportHeight - 74;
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

      ctx.fillStyle = '#bd896b';
      ctx.beginPath();
      ctx.moveTo(handX - 28 * scale, handY + 16 * scale);
      ctx.lineTo(handX + 8 * scale, handY + 5 * scale);
      ctx.lineTo(handX + 22 * scale, handY + 23 * scale);
      ctx.lineTo(handX - 10 * scale, handY + 39 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(handX + 16 * scale, handY + 13 * scale);
      ctx.rotate(swinging ? -.82 : -.28);
      ctx.fillStyle = '#745849';
      ctx.fillRect(-5 * scale, -7 * scale, 10 * scale, 29 * scale);
      ctx.fillStyle = '#c2a16e';
      ctx.fillRect(-17 * scale, 15 * scale, 34 * scale, 5 * scale);
      ctx.fillStyle = '#b7c8ca';
      ctx.strokeStyle = '#e0eaeb';
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.moveTo(-4 * scale, -5 * scale);
      ctx.lineTo(0, -66 * scale);
      ctx.lineTo(4 * scale, -5 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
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
