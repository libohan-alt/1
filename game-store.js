(function (global) {
  'use strict';

/* 雾村冒险 · 状态与存档（唯一状态持有者）

      所有可变游戏状态都放在本单元返回的 state 对象里；其它单元只通过
      app.store.state 读写，存档、活动战斗快照与模式判断也集中在这里。
      本单元不直接操作界面结构，提示文字通过 app.hud / app.dom 输出。 */

  function createStore(app) {
    var config = app.config;
    var dom = app.dom;

    function loadSave() {
      try {
        var raw = localStorage.getItem(config.SAVE_KEY);
        if (!raw) return defaultSave();
        var data = JSON.parse(raw);
        if (!data || typeof data !== 'object') data = {};
        var defeated = Array.isArray(data.defeated)
          ? data.defeated.filter(function (id) { return config.bosses.some(function (boss) { return boss.id === id; }); })
          : [];
        return {
          surname: typeof data.surname === 'string' ? data.surname.slice(0, 16) : '',
          defeated: defeated,
          bossDefeats: Number.isInteger(data.bossDefeats) && data.bossDefeats >= 0
            ? data.bossDefeats
            : defeated.length,
          comprehensiveDefeated: data.comprehensiveDefeated === true,
          difficulty: ['standard', 'easy', 'hard', '3d'].includes(data.difficulty)
            ? data.difficulty
            : 'standard',
          hardCorrectAnswers: Number.isInteger(data.hardCorrectAnswers) &&
            data.hardCorrectAnswers >= 0 ? data.hardCorrectAnswers : 0,
          villageKnowledge: Number.isInteger(data.villageKnowledge) && data.villageKnowledge >= 0
            ? data.villageKnowledge
            : 0,
          templeTrapWard: data.templeTrapWard === true,
          tutorialComplete: data.tutorialComplete === true,
          activeBattle: data.activeBattle && typeof data.activeBattle === 'object'
            ? data.activeBattle
            : null
        };
      } catch (error) {
        console.error('无法读取冒险存档：', error);
        return defaultSave();
      }
    }

    function defaultSave() {
      return {
        surname: '',
        defeated: [],
        bossDefeats: 0,
        comprehensiveDefeated: false,
        difficulty: 'standard',
        hardCorrectAnswers: 0,
        villageKnowledge: 0,
        templeTrapWard: false,
        tutorialComplete: false,
        activeBattle: null
      };
    }

    function saveProgress() {
      try {
        localStorage.setItem(config.SAVE_KEY, JSON.stringify(state.save));
        dom.saveNote.textContent = '进度保存在此浏览器';
      } catch (error) {
        console.error('无法保存冒险进度：', error);
        dom.saveNote.textContent = '存档失败：浏览器存储不可用';
        app.hud.announce('无法保存进度，请检查浏览器存储权限。');
      }
    }

    function saveActiveBattle() {
      if (state.mode !== 'battle' && state.mode !== 'question' && state.mode !== 'questionResult') return;
      var now = performance.now();
      state.save.activeBattle = {
        bossIds: state.battleBosses.slice(),
        isFinal: state.battleIsFinal,
        knowledge: state.knowledge,
        player: { x: state.player.x, y: state.player.y, facing: state.player.facing },
        cameraYaw: state.cameraYaw,
        cameraPitch: state.cameraPitch,
        enemies: state.enemies.map(function (enemy) {
          return {
            id: enemy.id,
            topicId: enemy.topicId,
            kind: enemy.kind,
            name: enemy.name,
            title: enemy.title,
            color: enemy.color,
            x: enemy.x,
            y: enemy.y,
            hp: enemy.hp,
            maxHp: enemy.maxHp,
            attacks: enemy.attacks || 0,
            minionRemaining: enemy.kind === 'boss' && isHardMode()
              ? Math.max(0, enemy.nextMinionAt - now)
              : null,
            alive: enemy.alive !== false
          };
        }),
        battleLog: state.battleLog.map(function (entry) { return entry; }),
        shield: state.buildingBuffs.shield,
        exposed: state.buildingBuffs.exposed,
        trapWard: state.buildingBuffs.trapWard
      };
      saveProgress();
    }

    function clearActiveBattle() {
      state.save.activeBattle = null;
      saveProgress();
    }

    function restoreActiveBattle() {
      var stored = state.save.activeBattle;
      if (!stored || !Array.isArray(stored.bossIds) || !stored.bossIds.length) return false;
      var validIds = stored.bossIds.filter(function (id) {
        return config.bosses.some(function (boss) { return boss.id === id; });
      });
      if (!validIds.length) return false;
      state.scene = 'arena';
      state.battleBosses = validIds;
      state.battleIsFinal = stored.isFinal === true ||
        (validIds.length === config.bosses.length && state.save.defeated.length === config.bosses.length);
      state.knowledge = Number.isInteger(stored.knowledge) ? stored.knowledge : (isEasyMode() ? 5 : 0);
      state.player = stored.player && Number.isInteger(stored.player.x) && Number.isInteger(stored.player.y)
        ? stored.player
        : { x: 2, y: 7, facing: 'right' };
      state.cameraYaw = Number.isFinite(stored.cameraYaw) ? stored.cameraYaw : 0;
      state.cameraPitch = Number.isFinite(stored.cameraPitch) ? stored.cameraPitch : 0;
      state.buildingBuffs = {
        shield: stored.shield || 0,
        exposed: stored.exposed || 0,
        trapWard: stored.trapWard === true
      };
      state.battleLog = Array.isArray(stored.battleLog) ? stored.battleLog : [];
      app.village.createArenaMap();
      state.traps = [
        { x: 4, y: 4, label: '薄冰' }, { x: 8, y: 7, label: '裂隙' },
        { x: 12, y: 10, label: '毒雾' }, { x: 18, y: 3, label: '薄冰' },
        { x: 19, y: 11, label: '裂隙' }, { x: 8, y: 3, label: '毒雾' },
        { x: 9, y: 2, label: '薄冰' }, { x: 12, y: 6, label: '裂隙' },
        { x: 3, y: 10, label: '毒雾' }
      ];
      state.portals = [
        { x: 3, y: 12, toX: 18, toY: 2 },
        { x: 18, y: 2, toX: 3, toY: 12 }
      ];
      state.enemies = Array.isArray(stored.enemies) ? stored.enemies.map(function (enemy) {
        var now = performance.now();
        return {
          id: enemy.id,
          topicId: enemy.topicId || enemy.id,
          kind: enemy.kind,
          name: enemy.name,
          title: enemy.title,
          color: enemy.color,
          x: enemy.x,
          y: enemy.y,
          hp: enemy.hp,
          maxHp: enemy.maxHp,
          attacks: enemy.attacks || 0,
          alive: enemy.alive !== false,
          nextMinionAt: now + (Number.isFinite(enemy.minionRemaining)
            ? enemy.minionRemaining
            : 60000),
          nextMove: now + 1500,
          nextAttack: now + 4200,
          attackEffect: null
        };
      }) : [];
      app.hud.setMode('battle');
      app.hud.updateSightLabel();
      dom.chapterTitle.textContent = state.battleIsFinal
        ? '终局之战'
        : config.getBoss(state.battleBosses[0]).name;
      app.hud.updateHud();
      app.hud.showSceneDialogue(
        state.battleIsFinal ? '三道雾影' : config.getBoss(state.battleBosses[0]).name,
        '试炼尚未结束，黑雾仍守在来路尽头。',
        5200
      );
      app.loop.draw();
      app.hud.announce('已恢复未完成的试炼。继续答题、移动或挥剑。');
      return true;
    }

    var state = {
      save: loadSave(),
      mode: 'intro',
      scene: 'village',
      player: { x: 2, y: 7, facing: 'right' },
      knowledge: 0,
      battleBosses: [],
      battleIsFinal: false,
      cameraYaw: 0,
      cameraPitch: 0,
      hardCorrectAnswers: 0,
      currentAnswerLabel: '',
      lastEnemyStatus: '',
      lastAccessibleStatus: '',
      enemies: [],
      traps: [],
      portals: [],
      walls: new Set(),
      buildings: [],
      usedBuildingEffects: new Set(),
      buildingBuffs: { shield: 0, exposed: 0, trapWard: false },
      nextBattleShield: 0,
      villageBlessingClaimed: false,
      runner: null,
      questionPools: {},
      activeQuestion: null,
      questionFromVillage: false,
      battleLog: [],
      swordEffects: [],
      lastPlayerAttack: 0,
      battlePauseAt: null,
      lastBattleUpdate: 0,
      animationFrameId: null,
      visibilityPausedAt: null,
      heldMovement: null,
      movementRepeatTimer: null,
      viewportWidth: 0,
      viewportHeight: 0,
      pixelRatio: 1,
      tileScale: 1
    };
    state.hardCorrectAnswers = state.save.hardCorrectAnswers;
    state.nextBattleTrapWard = state.save.templeTrapWard;
    state.viewportWidth = window.innerWidth;
    state.viewportHeight = window.innerHeight;

    function isEasyMode() {
      return state.save.difficulty === 'easy';
    }

    function isHardMode() {
      return state.save.difficulty === 'hard';
    }

    function is3DMode() {
      return state.save.difficulty === '3d';
    }

    function currentModeLabel() {
      return {
        standard: '标准',
        easy: '轻松',
        hard: '困难',
        '3d': '3D'
      }[state.save.difficulty] || '标准';
    }

    function hasClearedFog() {
      return config.bosses.every(function (boss) { return state.save.defeated.includes(boss.id); });
    }

    return {
      state: state,
      loadSave: loadSave,
      defaultSave: defaultSave,
      saveProgress: saveProgress,
      saveActiveBattle: saveActiveBattle,
      clearActiveBattle: clearActiveBattle,
      restoreActiveBattle: restoreActiveBattle,
      isEasyMode: isEasyMode,
      isHardMode: isHardMode,
      is3DMode: is3DMode,
      currentModeLabel: currentModeLabel,
      hasClearedFog: hasClearedFog
    };
  }

  global.FogboundStore = { create: createStore };
})(window);
