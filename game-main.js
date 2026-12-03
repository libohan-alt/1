(function (global) {
  'use strict';

  /* 雾村冒险 · 组合根（唯一知道“谁依赖谁”的地方）

     这里按依赖顺序创建各个单元，并把它们挂到同一个 app 上：
       config / store / geometry / ui / hud / loop / village / battle /
       ending / questions / help / keys
     单元之间只通过 app.<单元> 调用，不再共享脚本作用域里的裸变量。
     新增单元时，请在这里装配，并同步 sources.js 与 1/index.html 的加载顺序。 */

  var app = {
    content: global.FogboundGameContent,
    config: null,
    world: null,
    store: null,
    geometry: null,
    ui: null,
    hud: null,
    loop: null,
    village: null,
    battle: null,
    ending: null,
    questions: null,
    help: null,
    keys: null,
    dialogueUi: null,
    tutorial: null,
    villageUi: null,
    dom: {}
  };

  var dom = app.dom;
  dom.canvas = document.getElementById('world');
  dom.context = dom.canvas.getContext && dom.canvas.getContext('2d');
  dom.canvasFallback = document.getElementById('canvas-fallback');
  dom.overlay = document.createElement('div');
  dom.overlay.className = 'game-overlay';
  dom.overlay.hidden = true;
  dom.overlay.setAttribute('role', 'dialog');
  dom.overlay.setAttribute('aria-modal', 'true');
  document.querySelector('.game-frame').appendChild(dom.overlay);
  if (!dom.context) {
    dom.canvas.hidden = true;
    dom.canvasFallback.hidden = false;
    document.querySelector('.touch-controls').hidden = true;
  }

  dom.intro = document.getElementById('intro-panel');
  dom.adventure = document.getElementById('adventure');
  dom.nameForm = document.getElementById('name-form');
  dom.surnameInput = document.getElementById('surname');
  dom.chapterLabel = document.getElementById('chapter-label');
  dom.chapterTitle = document.getElementById('chapter-title');
  dom.hudName = document.getElementById('hud-name');
  dom.knowledgeCount = document.getElementById('knowledge-count');
  dom.bossProgress = document.getElementById('boss-progress');
  dom.enemyStatus = document.getElementById('enemy-status');
  dom.saveNote = document.getElementById('save-note');
  dom.leaveBattleAction = document.getElementById('leave-battle-action');
  dom.comprehensivePracticeLink = document.getElementById('comprehensive-practice-link');
  dom.difficultyToggle = document.getElementById('difficulty-toggle');
  dom.accessibleStatus = document.getElementById('accessible-status');
  dom.accessibleEvent = document.getElementById('accessible-event');
  dom.readMapStatus = document.getElementById('read-map-status');
  dom.tutorialReplay = document.getElementById('tutorial-replay');
  dom.continueBattleAction = document.getElementById('continue-battle-action');
  dom.taskNavigation = document.getElementById('task-navigation');
  dom.interactAction = document.getElementById('interact-action');
  dom.answerAction = document.getElementById('answer-action');
  dom.eventLog = document.getElementById('event-log');
  dom.sceneDialogue = document.getElementById('scene-dialogue');

  app.config = global.FogboundConfig.create(app.content);
  app.world = global.FogboundWorld.create(app.config.COLS, app.config.ROWS);
  app.store = global.FogboundStore.create(app);
  app.geometry = global.FogboundGeometry.create(app);
  app.ui = global.FogboundUi.create(app);
  app.hud = global.FogboundHud.create(app);

  app.dialogueUi = global.FogboundDialogue.create({
    element: app.ui.element,
    button: app.ui.button,
    openOverlay: app.ui.openOverlay,
    onLeave: function () {
      app.tutorial.cancel();
      app.hud.setMode('village');
      app.loop.draw();
      app.hud.announce('你暂时结束了交谈。雾仍笼罩着村庄，村民还在等候。');
    }
  });

  app.tutorial = global.FogboundTutorial.create({
    is3DMode: app.store.is3DMode,
    setMode: app.hud.setMode,
    getMode: function () { return app.store.state.mode; },
    announce: app.hud.announce,
    showDialogue: app.dialogueUi.show,
    openOverlay: app.ui.openOverlay,
    element: app.ui.element,
    button: app.ui.button,
    appendTranslationControl: app.ui.appendTranslationControl,
    getSave: function () { return app.store.state.save; },
    saveProgress: app.store.saveProgress
  });

  app.villageUi = global.FogboundVillageUi.create({
    bosses: app.config.bosses,
    element: app.ui.element,
    button: app.ui.button,
    openOverlay: app.ui.openOverlay,
    setMode: app.hud.setMode,
    getMode: function () { return app.store.state.mode; },
    draw: function () { app.loop.draw(); },
    announce: app.hud.announce,
    getSave: function () { return app.store.state.save; },
    isVillageBlessingClaimed: function () { return app.store.state.villageBlessingClaimed; },
    activateBuildingEffect: function (x, y) { app.village.activateBuildingEffect(x, y); },
    updateHud: app.hud.updateHud,
    hasNextBattleTrapWard: function () { return app.store.state.nextBattleTrapWard; },
    setNextBattleTrapWard: function (value) { app.store.state.nextBattleTrapWard = value; },
    saveProgress: app.store.saveProgress,
    appendTranslationControl: app.ui.appendTranslationControl
  });

  app.loop = global.FogboundLoop.create(app);
  app.village = global.FogboundVillage.create(app);
  app.battle = global.FogboundBattle.create(app);
  app.ending = global.FogboundEnding.create(app);

  var questionState = {};
  function exposeQuestionState(name, getter, setter) {
    var descriptor = { enumerable: true, get: getter };
    if (setter) descriptor.set = setter;
    Object.defineProperty(questionState, name, descriptor);
  }
  exposeQuestionState('mode', function () { return app.store.state.mode; });
  exposeQuestionState('enemies', function () { return app.store.state.enemies; });
  exposeQuestionState('questionFromVillage', function () { return app.store.state.questionFromVillage; }, function (value) { app.store.state.questionFromVillage = value; });
  exposeQuestionState('activeQuestion', function () { return app.store.state.activeQuestion; }, function (value) { app.store.state.activeQuestion = value; });
  exposeQuestionState('questionPools', function () { return app.store.state.questionPools; });
  exposeQuestionState('hardCorrectAnswers', function () { return app.store.state.hardCorrectAnswers; }, function (value) { app.store.state.hardCorrectAnswers = value; });
  exposeQuestionState('knowledge', function () { return app.store.state.knowledge; }, function (value) { app.store.state.knowledge = value; });
  exposeQuestionState('save', function () { return app.store.state.save; });
  exposeQuestionState('battleLog', function () { return app.store.state.battleLog; });
  exposeQuestionState('battlePauseAt', function () { return app.store.state.battlePauseAt; }, function (value) { app.store.state.battlePauseAt = value; });
  exposeQuestionState('swordEffects', function () { return app.store.state.swordEffects; });

  app.questions = global.FogboundQuestions.create(questionState, {
    bosses: app.config.bosses,
    isHardMode: app.store.isHardMode,
    isEasyMode: app.store.isEasyMode,
    openOverlay: app.ui.openOverlay,
    element: app.ui.element,
    button: app.ui.button,
    appendTranslationControl: app.ui.appendTranslationControl,
    announce: app.hud.announce,
    setMode: app.hud.setMode,
    draw: function () { app.loop.draw(); },
    updateHud: app.hud.updateHud,
    saveProgress: app.store.saveProgress,
    saveActiveBattle: app.store.saveActiveBattle,
    failBattle: app.battle.failBattle,
    leaveBattle: app.battle.leaveBattle
  });

  app.help = global.FogboundHelp.create({
    document: document,
    element: app.ui.element,
    button: app.ui.button,
    isGameActive: function () {
      var mode = app.store.state.mode;
      return mode === 'battle' || mode === 'village';
    },
    focusGame: function () { dom.canvas.focus(); }
  });

  app.keys = global.FogboundKeys.create(app);

  dom.nameForm.addEventListener('submit', function (event) {
    event.preventDefault();
    var surname = dom.surnameInput.value.trim();
    if (!surname) {
      dom.surnameInput.focus();
      return;
    }
    var save = app.store.state.save;
    save.surname = surname.slice(0, 16);
    save.defeated = [];
    save.bossDefeats = 0;
    save.comprehensiveDefeated = false;
    save.tutorialComplete = false;
    save.activeBattle = null;
    save.villageKnowledge = 0;
    save.hardCorrectAnswers = 0;
    app.store.state.hardCorrectAnswers = 0;
    save.difficulty = dom.nameForm.querySelector('input[name="difficulty"]:checked').value;
    app.store.saveProgress();
    dom.intro.hidden = true;
    dom.adventure.hidden = false;
    app.village.startVillageStory();
    app.loop.startAnimationLoop();
  });
  dom.nameForm.addEventListener('change', function (event) {
    if (event.target.name === 'difficulty') {
      document.body.dataset.difficulty = event.target.value;
    }
  });

  document.getElementById('reset-game').addEventListener('click', app.ending.resetAdventure);
  document.getElementById('help-toggle').addEventListener('click', app.help.show);
  dom.readMapStatus.addEventListener('click', function () {
    dom.accessibleEvent.textContent = '';
    window.setTimeout(function () {
      dom.accessibleEvent.textContent = dom.accessibleStatus.textContent;
    }, 40);
  });
  dom.tutorialReplay.addEventListener('click', app.village.showTutorial);
  dom.difficultyToggle.addEventListener('click', app.hud.toggleDifficulty);
  dom.continueBattleAction.addEventListener('click', function () {
    if (!app.store.restoreActiveBattle()) {
      app.hud.announce('没有可继续的未完成试炼。');
      app.hud.updateHud();
      return;
    }
    app.loop.startAnimationLoop();
  });
  dom.comprehensivePracticeLink.addEventListener('click', function (event) {
    if (app.store.state.save.defeated.length === app.config.bosses.length) return;
    event.preventDefault();
    app.hud.announce('先分别击败三位知识之主，综合练习才会向你开启。');
  });
  dom.answerAction.addEventListener('click', function () { app.questions.openQuestion(); });
  document.getElementById('attack-action').addEventListener('click', function () { app.battle.attack(); });
  dom.interactAction.addEventListener('click', function () { app.village.interact(); });
  dom.leaveBattleAction.addEventListener('click', function () { app.battle.leaveBattle(); });

  global.FogboundInput.bind({
    adventure: dom.adventure,
    handleKey: app.keys.handleKey,
    movePlayer: function (direction) {
      app.battle.movePlayer(app.store.is3DMode() ? app.geometry.touchDirectionTo3D(direction) : direction);
    },
    startHeldMovement: function (key, direction) {
      app.loop.startHeldMovement(key, app.store.is3DMode()
        ? app.geometry.touchDirectionTo3D(direction)
        : direction);
    },
    stopHeldMovement: app.loop.stopHeldMovement,
    getHeldMovement: function () { return app.store.state.heldMovement; }
  });
  window.addEventListener('resize', app.loop.resizeCanvas);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', app.loop.resizeCanvas);
  }
  document.addEventListener('visibilitychange', app.loop.pauseAnimationForHiddenPage);
  app.loop.resizeCanvas();

  if (app.store.state.save.surname) {
    dom.intro.hidden = true;
    dom.adventure.hidden = false;
    app.village.village();
    if (app.store.state.save.comprehensiveDefeated) app.ending.showEnding();
    else app.hud.announce('存档已载入。走近村民并按 E 继续冒险。');
  } else {
    dom.intro.hidden = false;
    dom.adventure.hidden = true;
  }
  app.loop.startAnimationLoop();
})(window);
