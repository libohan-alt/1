(function (global) {
  'use strict';

/* 雾村冒险 · 键盘输入

      把按键分派给对应单元：对话/帮助/引导、答题、战斗、村庄与移动。
      本单元只做分派与焦点保护，不持有业务状态。 */

  function createKeys(app) {
    var state = app.store.state;
    var config = app.config;
    var dom = app.dom;

    function handleKey(event) {
      var target = event.target;
      var keyName = event.key.toLowerCase();
      var codeName = event.code || '';
      var isTextInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      var isInteractiveTarget = target && target.closest &&
        target.closest('button, a, input, textarea, select, summary, [contenteditable="true"]');
      if (document.body.dataset.mode === 'standaloneQuiz') return;
      if (keyName === 'f1' || (keyName === '?' && !isTextInput)) {
        event.preventDefault();
        if (app.help.isOpen()) app.help.close();
        else app.help.show();
        return;
      }
      if (app.help.isOpen()) {
        if (keyName === 'escape') {
          event.preventDefault();
          app.help.close();
        } else app.hud.keepFocusInside(event, app.help.getPanel());
        return;
      }
      if (!isTextInput && !(target && target.closest &&
          target.closest('[contenteditable="true"]')) &&
          event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey &&
          /^F[2345]$/.test(codeName)) {
        event.preventDefault();
        event.stopPropagation();
        if (!state.save.surname) {
          app.hud.announce('请先开始冒险，再使用剧情跳转快捷键。');
          return;
        }
        if (codeName === 'F2') app.battle.jumpToBossAftermath('c1');
        else if (codeName === 'F3') app.battle.jumpToBossAftermath('c2');
        else if (codeName === 'F4') app.battle.jumpToBossAftermath('c3');
        else app.battle.jumpToEnding();
        return;
      }
      if (!dom.overlay.hidden) app.hud.keepFocusInside(event, dom.overlay);
      if (isTextInput) return;
      if ((!isInteractiveTarget || app.store.is3DMode()) &&
          (codeName.indexOf('Arrow') === 0 || keyName === ' ')) {
        event.preventDefault();
      }
      if (state.mode === 'dialogue') {
        if (keyName === 'e' && !isInteractiveTarget) app.village.interact();
        return;
      }
      if (state.mode === 'epilogue') {
        if (keyName === 'e' && !isInteractiveTarget) {
          var endingNext = dom.overlay.querySelector('.dialog-next');
          if (endingNext) endingNext.click();
        }
        return;
      }
      if (state.mode === 'question' || state.mode === 'villageQuestion') {
        if (/^[1-4]$/.test(keyName)) app.questions.answer(Number(keyName) - 1);
        return;
      }
      if (state.mode === 'schoolQuestion') {
        if (/^[1-4]$/.test(keyName)) app.village.answerSchoolQuestion(Number(keyName) - 1);
        return;
      }
      if (state.mode === 'tutorialQuestion') {
        if (/^[1-4]$/.test(keyName)) app.village.finishTutorialQuestion(Number(keyName) - 1);
        return;
      }
      if (state.mode === 'tutorialResult') {
        if (keyName === 'e' && !isInteractiveTarget) app.village.finishTutorial();
        return;
      }
      if (state.mode === 'questionResult' || state.mode === 'villageQuestionResult') {
        if (keyName === 'e' && !isInteractiveTarget) {
          var continueButton = dom.overlay.querySelector('.dialog-next');
          if (continueButton) continueButton.click();
        }
        return;
      }
      if (state.mode === 'battleReview') {
        if (keyName === 'e' && !isInteractiveTarget) {
          var reviewContinue = dom.overlay.querySelector('.dialog-next');
          if (reviewContinue) reviewContinue.click();
        }
        return;
      }
      if (state.mode === 'defeat') {
        if (keyName === 'r') {
          var retry = state.battleBosses.slice();
          app.battle.startBattle(retry, state.battleIsFinal);
        } else if (keyName === 'v') {
          app.village.village();
        }
        return;
      }
      var is3DMovementKey = app.store.is3DMode() &&
        (codeName.indexOf('Arrow') === 0 || ['w', 'a', 's', 'd'].includes(keyName));
      if (isInteractiveTarget && !is3DMovementKey) return;
      if (state.mode === 'village' && keyName === 'e') {
        app.village.interact();
        return;
      }
      if (state.mode !== 'village' && state.mode !== 'battle') return;
      if (app.store.is3DMode() && app.battle.adjustCamera(keyName)) {
        event.preventDefault();
        return;
      }
      var movement = app.store.is3DMode() ? {
        ArrowUp: 'forward',
        ArrowDown: 'backward',
        ArrowLeft: 'strafeLeft',
        ArrowRight: 'strafeRight'
      }[codeName] : ({
        w: 'up',
        s: 'down',
        a: 'left',
        d: 'right'
      }[keyName] || {
        ArrowUp: 'up',
        KeyW: 'up',
        ArrowDown: 'down',
        KeyS: 'down',
        ArrowLeft: 'left',
        KeyA: 'left',
        ArrowRight: 'right',
        KeyD: 'right'
      }[codeName]);
      if (movement) {
        event.preventDefault();
        app.loop.startHeldMovement(codeName || keyName, movement);
        return;
      }
      if (event.repeat) return;
      if (keyName === 'q' && (state.mode === 'battle' || (state.mode === 'village' && app.store.isHardMode()))) app.questions.openQuestion();
      else if (keyName === ' ' && state.mode === 'battle') app.battle.attack();
    }

    return {
      handleKey: handleKey
    };
  }

  global.FogboundKeys = { create: createKeys };
})(window);
