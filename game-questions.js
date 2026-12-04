(function (global) {
  'use strict';

  function createQuestionFlow(state, options) {
    function openQuestion() {
      state.questionFromVillage = state.mode === 'village' && options.isHardMode();
      if (state.mode !== 'battle' && !state.questionFromVillage) return;
      var livingBosses = state.enemies.filter(function (enemy) {
        return enemy.alive && enemy.kind === 'boss';
      });
      if (state.mode === 'battle' && !livingBosses.length) {
        options.announce('战场已肃清。');
        return;
      }
      if (!state.questionFromVillage) pauseBattleClock();
      var selectedBoss = state.questionFromVillage
        ? null
        : livingBosses[Math.floor(Math.random() * livingBosses.length)];
      var bossId = state.questionFromVillage
        ? options.bosses[Math.floor(Math.random() * options.bosses.length)].id
        : (selectedBoss.topicId || selectedBoss.id);
      var card = options.openOverlay('loadingQuestion', '准备题目',
        state.questionFromVillage ? '困难模式 · 答对两题获得 1 点知识' : '正在加载本场试炼的题库…');
      card.appendChild(options.element('p', 'overlay-copy', '首次加载时会准备这类题目，请稍候。'));
      global.FogboundData.loadCategory(bossId).then(function (bank) {
        if (state.mode !== 'loadingQuestion') return;
        state.activeQuestion = getQuestion(bossId, bank);
        renderBattleQuestion();
      }).catch(function (error) {
        if (state.mode !== 'loadingQuestion') return;
        card = options.openOverlay('questionLoadError', '题库加载失败', error.message);
        card.appendChild(options.element('p', 'overlay-copy',
          '请检查本地题库文件后重试；战斗不会因此扣除知识点。'));
        card.appendChild(options.button('重试加载', 'primary-button dialog-next', function () {
          options.setMode(state.questionFromVillage ? 'village' : 'battle');
          openQuestion();
        }));
        card.appendChild(options.button(state.questionFromVillage ? '返回村庄' : '返回战场',
          'quiet-button overlay-back', function () {
            if (!state.questionFromVillage) resumeBattleClock();
            options.setMode(state.questionFromVillage ? 'village' : 'battle');
            options.draw();
          }));
        card.querySelector('.dialog-next').focus();
      });
    }

    function renderBattleQuestion() {
      var questionMode = state.questionFromVillage ? 'villageQuestion' : 'question';
      var card = options.openOverlay(questionMode, '答题积攒知识',
        (options.isHardMode() ? '答对两题获得 1 点知识 · ' : '') +
          '按 1–' + state.activeQuestion.opts.length + ' 或点击选项');
      card.appendChild(options.element('p', 'question-sentence', state.activeQuestion.sent));
      if (state.activeQuestion.cn) {
        card.appendChild(options.element('p', 'question-hint', '（' + state.activeQuestion.cn + '）'));
      }
      options.appendTranslationControl(card, state.activeQuestion);
      var choices = options.element('div', 'question-options');
      state.activeQuestion.opts.forEach(function (option, index) {
        choices.appendChild(options.button((index + 1) + '. ' + option, 'answer-choice', function () {
          answer(index);
        }));
      });
      card.appendChild(choices);
      if (state.questionFromVillage) {
        card.appendChild(options.button('返回村庄', 'quiet-button overlay-back', resumeQuestion));
      } else {
        card.appendChild(options.button('返回战场', 'quiet-button overlay-back', resumeQuestion));
        card.appendChild(options.button('离开战场并复盘', 'quiet-button overlay-back', options.leaveBattle));
      }
      choices.querySelector('button').focus();
      options.updateHud();
    }

    function getQuestion(id, bank) {
      var queue = state.questionPools[id];
      if (!queue || !queue.length) {
        queue = global.Engine.seededShuffle(bank, Math.floor(Math.random() * 2147483647));
        state.questionPools[id] = queue;
      }
      return state.questionPools[id].shift();
    }

    function answer(index) {
      var fromVillage = state.mode === 'villageQuestion';
      if ((state.mode !== 'question' && !fromVillage) || !state.activeQuestion ||
          !Number.isInteger(index) || index < 0 || index >= state.activeQuestion.opts.length) return;
      var correct = index === state.activeQuestion.idx;
      var selected = state.activeQuestion.opts[index];
      if (correct) {
        if (options.isHardMode()) {
          state.hardCorrectAnswers++;
          if (state.hardCorrectAnswers >= 2) {
            state.knowledge++;
            state.hardCorrectAnswers -= 2;
          }
          state.save.hardCorrectAnswers = state.hardCorrectAnswers;
        } else {
          state.knowledge += options.isEasyMode() ? 2 : 1;
        }
      } else {
        state.knowledge = fromVillage ? Math.max(0, state.knowledge - 1) : state.knowledge - 1;
      }
      var question = state.activeQuestion;
      state.activeQuestion = null;
      state.battleLog.push({
        sent: question.sent,
        translation: question.translation || '',
        picked: selected,
        answer: question.opts[question.idx],
        why: question.why || '',
        correct: correct
      });
      var feedback = correct
        ? options.isHardMode()
          ? state.hardCorrectAnswers === 0 ? '知识点 +1' : '答对一题，再答对一题获得 1 点知识'
          : '知识点 +' + (options.isEasyMode() ? 2 : 1)
        : '知识点 -1';
      if (state.knowledge < 0 && !fromVillage) {
        options.failBattle('答错使知识点跌破了零，迷雾吞没了你的意识。');
        return;
      }
      if (fromVillage) {
        state.save.villageKnowledge = state.knowledge;
        state.save.hardCorrectAnswers = state.hardCorrectAnswers;
        options.saveProgress();
      } else options.saveActiveBattle();
      var resultMode = fromVillage ? 'villageQuestionResult' : 'questionResult';
      var card = options.openOverlay(resultMode, correct ? '判断正确' : '再辨一辨', feedback);
      card.appendChild(options.element('p', 'question-sentence', question.sent));
      if (question.translation) {
        card.appendChild(options.element('p', 'question-translation', question.translation));
      }
      card.appendChild(options.element('p', correct ? 'result-correct' : 'result-wrong',
        '你的答案：' + selected + '　·　正确答案：' + question.opts[question.idx]));
      if (!correct && question.why) card.appendChild(options.element('p', 'explanation', question.why));
      card.appendChild(options.button(fromVillage ? '再答一题' : '继续答题 · Enter',
        'primary-button dialog-next', continueQuestion));
      if (fromVillage) {
        card.appendChild(options.button('返回村庄', 'quiet-button overlay-back', resumeBattle));
      } else {
        card.appendChild(options.button('结束答题，返回战场', 'quiet-button overlay-back', resumeBattle));
        card.appendChild(options.button('退出战场并复盘', 'quiet-button overlay-back', options.leaveBattle));
      }
      card.querySelector('.dialog-next').focus();
      options.updateHud();
      options.announce(correct
        ? options.isHardMode()
          ? '答对了。答对两题获得 1 点知识，当前累计 ' + state.hardCorrectAnswers + ' / 2。'
          : '答对了，获得 ' + (options.isEasyMode() ? 2 : 1) + ' 点知识。'
        : '答错了，失去 1 点知识。');
    }

    function resumeBattle() {
      if (state.mode === 'villageQuestionResult') {
        options.setMode('village');
        options.draw();
        return;
      }
      if (state.mode !== 'questionResult') return;
      resumeBattleClock();
      options.setMode('battle');
      options.draw();
    }

    function resumeQuestion() {
      if (state.mode === 'villageQuestion') {
        state.activeQuestion = null;
        options.setMode('village');
        options.draw();
        return;
      }
      if (state.mode !== 'question') return;
      state.activeQuestion = null;
      resumeBattleClock();
      options.setMode('battle');
      options.draw();
    }

    function continueQuestion() {
      if (state.mode === 'villageQuestionResult') {
        options.setMode('village');
        openQuestion();
        return;
      }
      if (state.mode !== 'questionResult') return;
      options.setMode('battle');
      openQuestion();
    }

    function pauseBattleClock() {
      if (state.battlePauseAt == null) state.battlePauseAt = performance.now();
    }

    function resumeBattleClock() {
      if (state.battlePauseAt == null) return;
      var pausedFor = performance.now() - state.battlePauseAt;
      state.enemies.forEach(function (enemy) {
        enemy.nextMove += pausedFor;
        enemy.nextAttack += pausedFor;
        if (enemy.attackEffect) enemy.attackEffect.started += pausedFor;
        if (enemy.hitEffect) enemy.hitEffect.started += pausedFor;
      });
      state.swordEffects.forEach(function (effect) {
        effect.started += pausedFor;
      });
      state.battlePauseAt = null;
    }

    return {
      openQuestion: openQuestion,
      renderBattleQuestion: renderBattleQuestion,
      getQuestion: getQuestion,
      answer: answer,
      resumeBattle: resumeBattle,
      resumeQuestion: resumeQuestion,
      continueQuestion: continueQuestion,
      pauseBattleClock: pauseBattleClock,
      resumeBattleClock: resumeBattleClock
    };
  }

  global.FogboundQuestions = { create: createQuestionFlow };
})(window);
