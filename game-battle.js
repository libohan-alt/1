(function (global) {
  'use strict';

/* 雾村冒险 · 战斗流程

      负责开战、移动与挥剑、胜负结算、战报复盘与剧情跳转；战斗引擎在
      本单元内按显式接口创建，地图/存档/界面通过 app.geometry、app.store、
      app.hud 使用，村庄与结局通过 app.village / app.ending 调用。 */

  function createBattle(app) {
    var state = app.store.state;
    var config = app.config;
    var dom = app.dom;

    var battleState = {};
    function exposeBattleState(name, getter, setter) {
      var descriptor = { enumerable: true, get: getter };
      if (setter) descriptor.set = setter;
      Object.defineProperty(battleState, name, descriptor);
    }
    exposeBattleState('TILE', function () { return config.TILE; });
    exposeBattleState('COLS', function () { return config.COLS; });
    exposeBattleState('ROWS', function () { return config.ROWS; });
    exposeBattleState('DIRECTIONS', function () { return config.directions; });
    exposeBattleState('mode', function () { return state.mode; });
    exposeBattleState('player', function () { return state.player; });
    exposeBattleState('enemies', function () { return state.enemies; }, function (value) { state.enemies = value; });
    exposeBattleState('traps', function () { return state.traps; });
    exposeBattleState('swordEffects', function () { return state.swordEffects; }, function (value) { state.swordEffects = value; });
    exposeBattleState('knowledge', function () { return state.knowledge; }, function (value) { state.knowledge = value; });
    exposeBattleState('save', function () { return state.save; });
    exposeBattleState('buildingBuffs', function () { return state.buildingBuffs; });
    exposeBattleState('runner', function () { return state.runner; }, function (value) { state.runner = value; });

    var engine = global.FogboundBattleEngine.create(battleState, {
      key: app.geometry.key,
      blocked: app.geometry.blocked,
      enemyAt: app.geometry.enemyAt,
      isHardMode: app.store.isHardMode,
      isEasyMode: app.store.isEasyMode,
      is3DMode: app.store.is3DMode,
      announce: app.hud.announce,
      updateHud: app.hud.updateHud,
      saveProgress: app.store.saveProgress,
      updateSightLabel: app.hud.updateSightLabel,
      finishBattle: finishBattle,
      failBattle: failBattle,
      saveActiveBattle: app.store.saveActiveBattle
    });

    function startBattle(bossIds, finalBattle) {
      state.scene = 'arena';
      state.battleBosses = bossIds.slice();
      state.battleIsFinal = finalBattle === true;
      state.knowledge = app.store.isEasyMode() ? 5 : 0;
      state.buildingBuffs = {
        shield: state.nextBattleShield,
        exposed: 0,
        trapWard: state.nextBattleTrapWard
      };
      state.nextBattleShield = 0;
      state.nextBattleTrapWard = false;
      state.save.templeTrapWard = false;
      state.usedBuildingEffects.clear();
      state.battleLog = [];
      state.swordEffects = [];
      state.activeQuestion = null;
      state.battlePauseAt = null;
      state.player = { x: 2, y: 7, facing: 'right' };
      app.village.createArenaMap();
      state.traps = [
        { x: 4, y: 4, label: '薄冰' },
        { x: 8, y: 7, label: '裂隙' },
        { x: 12, y: 10, label: '毒雾' },
        { x: 18, y: 3, label: '薄冰' },
        { x: 19, y: 11, label: '裂隙' },
        { x: 8, y: 3, label: '毒雾' },
        { x: 9, y: 2, label: '薄冰' },
        { x: 12, y: 6, label: '裂隙' },
        { x: 3, y: 10, label: '毒雾' }
      ];
      state.portals = [
        { x: 3, y: 12, toX: 18, toY: 2 },
        { x: 18, y: 2, toX: 3, toY: 12 }
      ];
      state.enemies = [];
      var now = performance.now();
      var spots = [];
      for (var y = 1; y < config.ROWS - 1; y++) {
        for (var x = 1; x < config.COLS - 1; x++) {
          var distance = Math.abs(x - state.player.x) + Math.abs(y - state.player.y);
          if (!app.geometry.blocked(x, y) && !isTrap(x, y) && distance >= 7 &&
              !(x === state.player.x && y === state.player.y)) {
            spots.push({ x: x, y: y, distance: distance });
          }
        }
      }
      spots.sort(function (a, b) { return b.distance - a.distance || b.x - a.x; });
      var selectedSpots = [];
      while (selectedSpots.length < bossIds.length && spots.length) {
        var selected = spots.shift();
        if (selectedSpots.every(function (spot) {
          return Math.abs(selected.x - spot.x) + Math.abs(selected.y - spot.y) > 1;
        })) selectedSpots.push(selected);
      }
      bossIds.forEach(function (id, index) {
        var boss = config.getBoss(id);
        if (!boss || !selectedSpots[index]) return;
        state.enemies.push({
          id: 'boss-' + id + '-' + index,
          topicId: id,
          kind: 'boss',
          name: app.store.isHardMode() ? boss.name + ' ' + (index + 1) : boss.name,
          title: boss.title,
          color: boss.color,
          x: selectedSpots[index].x,
          y: selectedSpots[index].y,
          hp: app.store.isHardMode() ? 50 : app.store.isEasyMode() ? 14 : 20,
          maxHp: app.store.isHardMode() ? 50 : app.store.isEasyMode() ? 14 : 20,
          attacks: 0,
          nextMinionAt: now + 60000,
          nextMove: now + 1500,
          nextAttack: now + 4200,
          attackEffect: null,
          alive: true
        });
        state.questionPools[id] = [];
      });
      app.hud.setMode('battle');
      app.hud.updateSightLabel();
      dom.chapterTitle.textContent = state.battleIsFinal
        ? '终局之战'
        : bossIds.length > 1
          ? config.getBoss(bossIds[0]).name + ' · 五位之战'
          : config.getBoss(bossIds[0]).name;
      app.store.saveActiveBattle();
      app.hud.announce('试炼开始 · ' + (app.store.isHardMode()
        ? '困难模式：每位 boss 50 点生命，攻击造成 20 点伤害；每分钟各召来一只小怪。'
        : app.store.isEasyMode() ? '轻松模式：初始 5 点知识，答对 +2。' : '标准规则：知识从 0 开始。') +
        ' 按 Q 答题；攻击代价与敌人生命显示在状态栏。');
      app.hud.updateHud();
      app.hud.showSceneDialogue(
        state.battleIsFinal ? '三道雾影' : config.getBoss(bossIds[0]).name,
        state.battleIsFinal
          ? '最后的迷雾合拢在四周，知识之主已在钟声尽头等候。'
          : '黑雾封住来路；答题积攒光亮，挥剑守住站立之处。',
        5600
      );
      app.loop.draw();
      document.getElementById('answer-action').focus();
    }

    function movePlayer(direction) {
      var vector = app.store.is3DMode() ? app.geometry.relativeMoveVector(direction) : config.directions[direction];
      if (!vector || (state.mode !== 'village' && state.mode !== 'battle')) return;
      if (!app.store.is3DMode()) state.player.facing = direction;
      var nx = state.player.x + vector.x;
      var ny = state.player.y + vector.y;
      if (app.geometry.blocked(nx, ny) || app.geometry.enemyAt(nx, ny) || app.geometry.npcAt(nx, ny)) {
        app.loop.draw();
        return;
      }

      if (state.mode === 'battle' || (state.mode === 'village' && app.store.isHardMode())) {
        if (state.knowledge < 1) {
          if (state.mode === 'battle') failBattle('知识点不足，无法继续移动。');
          else app.hud.announce('知识点不足，先按 Q 答题补充知识，再继续移动。');
          return;
        }
        state.knowledge--;
      }
      state.player.x = nx;
      state.player.y = ny;
      if (state.mode === 'village' && app.store.isHardMode()) {
        state.save.villageKnowledge = state.knowledge;
        app.store.saveProgress();
      }
      if (state.mode === 'battle') app.store.saveActiveBattle();
      var portal = state.portals.filter(function (item) { return item.x === nx && item.y === ny; })[0];
      if (portal && !app.geometry.blocked(portal.toX, portal.toY) && !app.geometry.enemyAt(portal.toX, portal.toY)) {
        state.player.x = portal.toX;
        state.player.y = portal.toY;
        app.hud.announce('传送门将你送往迷宫的另一端。');
      }
      var trap = state.traps.filter(function (item) { return item.x === state.player.x && item.y === state.player.y; })[0];
      if (trap) {
        if (state.buildingBuffs.trapWard) {
          state.buildingBuffs.trapWard = false;
          app.hud.announce('庙宇护符亮起，抵消了' + trap.label + '陷阱的伤害。');
        } else {
          var trapDamage = app.store.isEasyMode() ? 1 : 2;
          state.knowledge -= trapDamage;
          app.hud.announce('你踏入' + trap.label + '陷阱，损失 ' + trapDamage + ' 点知识。');
          if (state.knowledge < 0) {
            app.hud.updateHud();
            failBattle('知识点跌破了零，迷雾吞没了你的意识。');
            return;
          }
        }
      }
      app.village.activateBuildingEffect(state.player.x, state.player.y);
      app.hud.updateHud();
      if (state.mode === 'battle') app.store.saveActiveBattle();
      app.loop.draw();
      if (state.scene === 'village' && app.tutorial.getStage() === 'move' && state.player.x === 3 && state.player.y === 7) {
        app.village.continueTutorialAfterMove();
      }
    }

    function adjustCamera(keyName) {
      if (!app.store.is3DMode()) return false;
      var turnStep = Math.PI / 36;
      var pitchStep = .035;
      if (keyName === 'a') state.cameraYaw -= turnStep;
      else if (keyName === 'd') state.cameraYaw += turnStep;
      else if (keyName === 'w') state.cameraPitch = Math.min(.35, state.cameraPitch + pitchStep);
      else if (keyName === 's') state.cameraPitch = Math.max(-.35, state.cameraPitch - pitchStep);
      else return false;
      state.player.facing = app.geometry.directionFromYaw(state.cameraYaw);
      app.loop.draw();
      return true;
    }

    function attack() {
      if (state.mode !== 'battle') return;
      var now = performance.now();
      if (now - state.lastPlayerAttack < 260) return;
      state.lastPlayerAttack = now;
      if (state.knowledge < 1) {
        failBattle('知识点不足，无法挥剑。');
        return;
      }
      state.knowledge--;
      if (app.store.is3DMode()) state.player.facing = app.geometry.directionFromYaw(state.cameraYaw);
      state.swordEffects.push({
        x: state.player.x,
        y: state.player.y,
        direction: state.player.facing,
        team: 'player',
        started: now,
        duration: 460,
        maxRadius: config.TILE * 2,
        hit: new Set()
      });
      app.hud.announce('挥剑斩出扩展剑弧，消耗 1 点知识。');
      app.hud.updateHud();
      app.store.saveActiveBattle();
      app.loop.draw();
    }

    function failBattle(message) {
      if (state.mode !== 'battle' && state.mode !== 'question' && state.mode !== 'questionResult') return;
      state.activeQuestion = null;
      state.battlePauseAt = null;
      state.knowledge = 0;
      app.store.clearActiveBattle();
      app.hud.updateHud();
      app.hud.announce(message);
      var retryIds = state.battleBosses.slice();
      var card = app.ui.openOverlay('defeat', '雾再次吞没了道路', '挑战失败');
      card.appendChild(app.ui.element('p', 'overlay-copy', message + ' 本局知识点已清空，可以重新挑战或回到村庄。'));
      var defeatedBoss = config.getBoss(state.battleBosses[0]);
      if (defeatedBoss) {
        card.appendChild(app.ui.element('p', 'dialogue-line',
          '雾中传来' + defeatedBoss.name + '的低语：「路还没有走完。先听清题目的线索，再决定下一步。」'));
      }
      card.appendChild(app.ui.button('重新挑战', 'primary-button', function () {
        startBattle(retryIds, state.battleIsFinal);
      }));
      card.appendChild(app.ui.button('回到村庄并复盘', 'quiet-button overlay-back', function () {
        showBattleReview('失败 · 本局解析', app.village.village);
      }));
      card.querySelector('button').focus();
      app.hud.updateHud();
    }

    function finishBattle() {
      state.battleBosses.forEach(function (id) {
        if (!state.save.defeated.includes(id)) state.save.defeated.push(id);
      });
      if (state.battleIsFinal) state.save.comprehensiveDefeated = true;
      app.store.clearActiveBattle();
      app.store.saveProgress();
      app.hud.updateSightLabel();
      showBattleReview('胜利 · 试炼复盘', afterBattle);
    }

    function afterBattle() {
      if (state.save.comprehensiveDefeated) {
        app.ending.showEnding();
        return;
      }
      showPostBossScene();
    }

    function showPostBossScene(bossId) {
      var defeatedBoss = config.getBoss(bossId || state.battleBosses[0]);
      if (!defeatedBoss) return;
      app.village.village();
      state.runner = { x: config.COLS - 2, y: 7, nextStep: performance.now() + 350 };
      var lines = [
        '村民们从屋檐下走出来，望着退散的雾，彼此传递着消息。「英语王真的打败了知识之主！你看，街角的灯又亮起来了。」',
        defeatedBoss.aftermath,
        '阿砚把三盏灯并排放在门前：「你带回来的不只是胜利，还有能说清时间、起点与归途的语言。每驱散一层雾，我们就能多看见一条回家的路。」'
      ];
      if (state.save.defeated.length === config.bosses.length) {
        lines.push('一位年轻村民穿过薄雾跑来，低声道：「三位知识之主仍不死心，正于雾底重聚。他们要一同卷土重来——请为最后的综合试炼做好准备。」');
        lines.push('阿砚指向村口出生点旁新立的石碑：「这是村民为你立下的纪念。去看看吧；等你准备好，再迎接最后的试炼。」');
      } else {
        lines.push('一位年轻村民穿过薄雾跑来，停在你面前：「远处还有雾没有散去。还有别的知识之主，请再帮我们一次吧。」');
      }
      app.dialogueUi.show('雾中的传颂', lines, function () {
        app.village.showSelection();
      }, '归村 · 人们传颂着你的事迹');
    }

    function jumpToBossAftermath(bossId) {
      var boss = config.getBoss(bossId);
      if (!boss) return;
      app.loop.stopHeldMovement();
      if (!state.save.defeated.includes(bossId)) state.save.defeated.push(bossId);
      state.save.bossDefeats = Math.max(state.save.bossDefeats, state.save.defeated.length);
      app.store.saveProgress();
      showPostBossScene(bossId);
    }

    function jumpToEnding() {
      app.loop.stopHeldMovement();
      state.save.defeated = config.bosses.map(function (boss) { return boss.id; });
      state.save.bossDefeats = config.bosses.length;
      state.save.comprehensiveDefeated = true;
      app.store.saveProgress();
      app.ending.showEnding();
    }

    function showBattleReview(title, onComplete) {
      var card = app.ui.openOverlay('battleReview', title, '本局答题解析 · 共 ' + state.battleLog.length + ' 题');
      if (!state.battleLog.length) {
        card.appendChild(app.ui.element('p', 'overlay-copy', '本局没有完成答题。'));
      }
      state.battleLog.forEach(function (entry, index) {
        var item = app.ui.element('section', 'battle-review-item');
        item.appendChild(app.ui.element('h3', 'battle-review-question', (index + 1) + '. ' + entry.sent));
        if (entry.translation) item.appendChild(app.ui.element('p', 'question-translation', entry.translation));
        item.appendChild(app.ui.element(
          'p',
          entry.correct ? 'result-correct' : 'result-wrong',
          '你的答案：' + entry.picked + '　·　正确答案：' + entry.answer
        ));
        if (entry.why) item.appendChild(app.ui.element('p', 'explanation', entry.why));
        card.appendChild(item);
      });
      card.appendChild(app.ui.button('继续', 'primary-button dialog-next', onComplete));
      card.querySelector('.dialog-next').focus();
    }

    function leaveBattle() {
      if (state.mode !== 'battle' && state.mode !== 'question' && state.mode !== 'questionResult') return;
      state.activeQuestion = null;
      state.battlePauseAt = null;
      app.store.saveActiveBattle();
      showBattleReview('离开战场 · 本局解析', function () {
        app.village.village();
        app.hud.announce('你离开了战场。未击败的知识之主仍在迷宫中。');
      });
    }

    function isTrap(x, y) { return engine.isTrap(x, y); }
    function updateBattle(now) { engine.updateBattle(now); }
    function updateRunner(now) { engine.updateRunner(now); }

    return {
      startBattle: startBattle,
      movePlayer: movePlayer,
      adjustCamera: adjustCamera,
      attack: attack,
      failBattle: failBattle,
      finishBattle: finishBattle,
      afterBattle: afterBattle,
      showPostBossScene: showPostBossScene,
      jumpToBossAftermath: jumpToBossAftermath,
      jumpToEnding: jumpToEnding,
      showBattleReview: showBattleReview,
      leaveBattle: leaveBattle,
      isTrap: isTrap,
      updateBattle: updateBattle,
      updateRunner: updateRunner
    };
  }

  global.FogboundBattle = { create: createBattle };
})(window);
