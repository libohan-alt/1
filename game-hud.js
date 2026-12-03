(function (global) {
  'use strict';

/* 雾村冒险 · 状态栏与播报

      负责 HUD、任务导航、难度切换、事件播报、读屏描述与焦点循环。
      只通过 app.store 读写状态，并通过 app.village.closestInteractionTarget
      获取邻近目标（调用时才解析，避免与村庄单元形成初始化环）。 */

  function createHud(app) {
    var state = app.store.state;
    var config = app.config;
    var dom = app.dom;

    function updateSightLabel() {
      dom.chapterLabel.textContent = (state.scene === 'arena' ? '试炼' : '雾村') +
        (app.store.hasClearedFog()
          ? ' · 迷雾已散'
          : ' · 视野 +' + (state.save.bossDefeats * config.FOG_RADIUS_PER_BOSS).toFixed(2) + ' 格');
    }

    function updateDifficultyControl() {
      dom.difficultyToggle.textContent = '当前模式：' + app.store.currentModeLabel() + '（点击切换）';
      dom.difficultyToggle.setAttribute('aria-pressed', String(app.store.isHardMode() || app.store.is3DMode()));
      document.body.dataset.difficulty = state.save.difficulty;
      document.getElementById('controls-hint').textContent = app.store.is3DMode()
        ? '方向键前进/后退/横移 · W/S 调整上下视角 · A/D 转向 · E 交谈或互动 · Q 答题 · Space 挥剑击退敌人 · F1 游戏说明'
        : '方向键 / WASD 移动 · E 与村民交谈或互动建筑 · Q 原地答题 · Space 挥剑（消耗 1 点）· F1 / ? 游戏说明';
    }

    function updateTaskNavigation() {
      if (!dom.taskNavigation) return;
      dom.taskNavigation.textContent = '';
      if (state.save.comprehensiveDefeated) {
        dom.taskNavigation.appendChild(app.ui.element('p', 'task-current', '主线已完成：雾村黎明'));
      } else if (state.save.defeated.length === config.bosses.length) {
        dom.taskNavigation.appendChild(app.ui.element('p', 'task-current', '当前任务：完成综合试炼'));
      } else {
        var remaining = config.bosses.filter(function (boss) { return !state.save.defeated.includes(boss.id); });
        if (remaining.length) {
          dom.taskNavigation.appendChild(app.ui.element('p', 'task-current',
            '当前任务：击败 ' + remaining[0].name + '（' + remaining[0].title + '）'));
        }
      }
      config.bosses.forEach(function (boss) {
        var done = state.save.defeated.includes(boss.id);
        dom.taskNavigation.appendChild(app.ui.element('p', done ? 'task-done' : 'task-pending',
          (done ? '已完成：' : '未完成：') + boss.title));
      });
      if (dom.continueBattleAction) {
        dom.continueBattleAction.hidden = !state.save.activeBattle || state.mode === 'battle';
      }
    }

    function toggleDifficulty() {
      if (state.mode !== 'village') {
        announce('请回到村庄后再切换冒险难度。');
        return;
      }
      var modes = ['standard', 'easy', 'hard', '3d'];
      state.save.difficulty = modes[(modes.indexOf(state.save.difficulty) + 1) % modes.length];
      app.store.saveProgress();
      updateDifficultyControl();
      announce({
        standard: '已切换为标准模式。',
        easy: '已切换为轻松模式：每场战斗以 5 点知识开始，答对获得 2 点。',
        hard: '已切换为困难模式：村庄移动和互动消耗知识，答对两题获得 1 点；每位存活 boss 每分钟召来一只小怪。',
        '3d': '已切换为 3D 模式：第一人称实体墙视角，W/S 调整上下视角、A/D 转向，方向键移动；攻击可击退敌人。'
      }[state.save.difficulty]);
      updateHud();
    }

    function announce(message) {
      dom.eventLog.textContent = message;
      dom.accessibleEvent.textContent = message;
    }

    var sceneDialogueTimer = null;

    function showSceneDialogue(speaker, text, duration) {
      if (!dom.sceneDialogue) return;
      if (sceneDialogueTimer !== null) window.clearTimeout(sceneDialogueTimer);
      var speakerNode = dom.sceneDialogue.querySelector('.scene-dialogue-speaker');
      var textNode = dom.sceneDialogue.querySelector('.scene-dialogue-text');
      speakerNode.textContent = speaker || '';
      textNode.textContent = text || '';
      dom.sceneDialogue.hidden = false;
      dom.sceneDialogue.classList.remove('scene-dialogue-enter');
      void dom.sceneDialogue.offsetWidth;
      dom.sceneDialogue.classList.add('scene-dialogue-enter');
      sceneDialogueTimer = window.setTimeout(function () {
        dom.sceneDialogue.hidden = true;
        sceneDialogueTimer = null;
      }, duration || 5200);
    }

    function hideSceneDialogue() {
      if (sceneDialogueTimer !== null) window.clearTimeout(sceneDialogueTimer);
      sceneDialogueTimer = null;
      if (dom.sceneDialogue) dom.sceneDialogue.hidden = true;
    }

    function updateAccessibleStatus() {
      var status = state.scene === 'village' ? '雾村' : '迷宫试炼';
      var parts = [status + '。当前位置：第 ' + (state.player.x + 1) + ' 列，第 ' + (state.player.y + 1) + ' 行。'];
      if (state.scene === 'village') {
        var nearby = app.village.closestInteractionTarget();
        if (nearby) {
          parts.push('附近是' + nearby.name + '，距离 ' + nearby.distance +
            ' 格，可按 E 或点' + (nearby.type === 'npc' ? '交谈' : '互动') + '。');
        } else {
          var nearest = config.npcs.map(function (npc) {
            var dx = npc.x - state.player.x;
            var dy = npc.y - state.player.y;
            return {
              npc: npc,
              distance: Math.abs(dx) + Math.abs(dy),
              direction: (dy < 0 ? '北' : dy > 0 ? '南' : '') +
                (dx < 0 ? '西' : dx > 0 ? '东' : '')
            };
          }).sort(function (a, b) { return a.distance - b.distance; })[0];
          parts.push('最近的村民是' + nearest.npc.name + '，在' + nearest.direction +
            '方约 ' + nearest.distance + ' 格。');
        }
        if (state.nextBattleShield) parts.push('守夜护盾 ' + state.nextBattleShield + ' 点。');
        if (state.nextBattleTrapWard) parts.push('庙宇护符可抵消下一场战斗的一次陷阱伤害。');
      } else {
        var living = state.enemies.filter(function (enemy) { return enemy.alive; });
        parts.push(living.length
          ? '尚有 ' + living.length + ' 名敌人：' + living.slice(0, 5).map(function (enemy) {
            return enemy.name + '，' + enemy.hp + ' 点生命';
          }).join('；') + (living.length > 5 ? '；另有 ' + (living.length - 5) + ' 名' : '') + '。'
          : '战场已肃清。');
        var nearbyTrap = state.traps.filter(function (trap) {
          return Math.abs(trap.x - state.player.x) + Math.abs(trap.y - state.player.y) <= 1;
        })[0];
        if (nearbyTrap) parts.push('附近有' + nearbyTrap.label + '陷阱，踩中会损失 ' +
          (app.store.isEasyMode() ? 1 : 2) + ' 点知识。');
        var nearbyEffect = state.buildings.filter(function (building) {
          return building.effect && !state.usedBuildingEffects.has(building.effect.name) &&
            Math.abs(building.effect.x - state.player.x) + Math.abs(building.effect.y - state.player.y) <= 2;
        })[0];
        if (nearbyEffect) parts.push('附近是' + nearbyEffect.effect.name + '，' + nearbyEffect.effect.description);
        var nearbyPortal = state.portals.filter(function (portal) {
          return Math.abs(portal.x - state.player.x) + Math.abs(portal.y - state.player.y) <= 1;
        })[0];
        if (nearbyPortal) parts.push('身边有蓝色传送门，可通往迷宫另一端。');
        if (state.buildingBuffs.shield > 0) parts.push('护盾 ' + state.buildingBuffs.shield + ' 点。');
        if (state.buildingBuffs.exposed > 0) parts.push('易伤效果会使下一次受击额外损失 ' + state.buildingBuffs.exposed + ' 点。');
        if (state.buildingBuffs.trapWard) parts.push('庙宇护符可抵消一次陷阱伤害。');
        parts.push('按 Q 答题积攒知识；移动和挥剑各消耗 1 点。');
      }
      parts.push('当前知识点 ' + state.knowledge + '。');
      var statusText = parts.join('');
      if (statusText !== state.lastAccessibleStatus) {
        dom.accessibleStatus.textContent = statusText;
        state.lastAccessibleStatus = statusText;
      }
    }

    function keepFocusInside(event, container) {
      if (event.key !== 'Tab') return;
      var focusable = container.querySelectorAll(
        'button:not([disabled]):not([hidden]), a[href]:not([hidden]), input:not([disabled]):not([hidden])'
      );
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey &&
          (document.activeElement === last || !container.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }

    function setMode(next) {
      state.mode = next;
      dom.overlay.hidden = true;
      dom.overlay.textContent = '';
      document.body.dataset.mode = next;
      dom.leaveBattleAction.hidden = next !== 'battle';
      if (next === 'dialogue' || next === 'question' || next === 'questionResult') hideSceneDialogue();
      updateHud();
      if ((next === 'village' || next === 'battle') && !dom.canvas.hidden) dom.canvas.focus();
    }

    function updateHud() {
      dom.hudName.textContent = state.save.surname || '—';
      dom.knowledgeCount.textContent = String(state.knowledge);
      dom.bossProgress.textContent = state.save.defeated.length + ' / 3';
      updateTaskNavigation();
      updateDifficultyControl();
      var comprehensiveUnlocked = state.save.defeated.length === config.bosses.length;
      dom.comprehensivePracticeLink.setAttribute('aria-disabled', String(!comprehensiveUnlocked));
      dom.comprehensivePracticeLink.tabIndex = comprehensiveUnlocked ? 0 : -1;
      dom.comprehensivePracticeLink.textContent = comprehensiveUnlocked
        ? '综合练习'
        : '综合练习（击败三位知识之主解锁）';
      dom.enemyStatus.hidden = state.mode !== 'battle' && state.mode !== 'question' && state.mode !== 'questionResult';
      dom.leaveBattleAction.hidden = state.mode !== 'battle';
      var interactionTarget = state.mode === 'village' ? app.village.closestInteractionTarget() : null;
      var interactionLabel = interactionTarget
        ? (interactionTarget.type === 'npc' ? '交谈' : '互动')
        : '交谈 / 互动';
      if (dom.interactAction.textContent !== interactionLabel) dom.interactAction.textContent = interactionLabel;
      dom.interactAction.setAttribute('aria-label', interactionTarget
        ? (interactionTarget.type === 'npc' ? '与' : '使用') + interactionTarget.name
        : '交谈或使用附近建筑');
      var answerLabel = app.store.isHardMode() && state.mode === 'village'
        ? '答题补充知识'
        : '答题';
      if (state.currentAnswerLabel !== answerLabel) {
        dom.answerAction.textContent = answerLabel;
        var shortcut = document.createElement('kbd');
        shortcut.textContent = 'Q';
        dom.answerAction.appendChild(shortcut);
        state.currentAnswerLabel = answerLabel;
      }
      if (!dom.enemyStatus.hidden) {
        var livingEnemies = state.enemies.filter(function (enemy) { return enemy.alive; });
        var statusText = livingEnemies.slice(0, 5).map(function (enemy) {
            return enemy.name + ' ' + enemy.hp + '/' + enemy.maxHp;
          }).join('　·　') || '战场已肃清';
        if (livingEnemies.length > 5) statusText += '　·　另有 ' + (livingEnemies.length - 5) + ' 名敌人';
        if (state.buildingBuffs.shield > 0) statusText += '　·　护盾 ' + state.buildingBuffs.shield;
        if (state.buildingBuffs.exposed > 0) statusText += '　·　易伤 +' + state.buildingBuffs.exposed;
        if (state.buildingBuffs.trapWard) statusText += '　·　陷阱护符';
        if (state.nextBattleShield > 0 && state.mode !== 'battle') statusText += '　·　守夜护盾 ' + state.nextBattleShield;
        if (statusText !== state.lastEnemyStatus) {
          dom.enemyStatus.textContent = statusText;
          state.lastEnemyStatus = statusText;
        }
      }
      updateAccessibleStatus();
    }

    return {
      updateSightLabel: updateSightLabel,
      updateDifficultyControl: updateDifficultyControl,
      updateTaskNavigation: updateTaskNavigation,
      toggleDifficulty: toggleDifficulty,
      announce: announce,
      updateAccessibleStatus: updateAccessibleStatus,
      keepFocusInside: keepFocusInside,
      setMode: setMode,
      showSceneDialogue: showSceneDialogue,
      hideSceneDialogue: hideSceneDialogue,
      updateHud: updateHud
    };
  }

  global.FogboundHud = { create: createHud };
})(window);
