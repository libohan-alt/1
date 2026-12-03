(function (global) {
  'use strict';

  function createTutorial(options) {
    var stage = null;
    var question = null;

    function show() {
      stage = 'move';
      options.showDialogue('阿砚的引路课', [
        options.is3DMode()
          ? '「先学会在村里走路。3D 模式下方向键↑前进、↓后退、←→横移；A/D 转向，W/S 调整上下视角。手机请横屏并按住屏幕方向键。靠近村民后按 E，或点‘交谈’听故事。」'
          : '「先学会在村里走路。电脑可用方向键或 WASD；手机请横屏，再按住屏幕方向键。靠近村民后按 E，或点‘交谈’听故事。」',
        '「进入试炼后，Q 原地答题、数字键 1–4 选择，答对积攒知识；Space 挥剑，每次移动和挥剑都消耗 1 点知识。剑弧会向前扩展。」',
        '「标准模式保留原有挑战：每局从 0 点知识开始，答对 +1，答错 -1；轻松模式每局从 5 点开始，答对 +2，敌人与陷阱伤害较低。可在村庄状态菜单切换，离开后生效。」',
        '「留意状态菜单中的敌人生命、护盾和易伤；读屏用户可按‘朗读地图与状态’获知位置、附近人物与敌人，事件会自动播报。弹窗可用 Tab 循环焦点，Esc 关闭说明，F1 或 ? 随时重开说明。」',
        '「地图也可用触屏方向键与动作按钮操作；地图若无法显示，独立练习仍可使用。眼前这条村路没有敌人，也不会消耗知识。」',
        options.is3DMode()
          ? '「现在按方向键↑向前一步到我身边，完成后再与我交谈，最后试答一道不计分的语法题。随时可以跳过；也可从状态菜单重看引导。」'
          : '「现在向右走一步到我身边，完成后再与我交谈，最后试答一道不计分的语法题。随时可以跳过；也可从状态菜单重看引导。」'
      ], function () {
        options.setMode('village');
        options.announce('引导练习 1/3：向右走一步靠近阿砚。村庄移动安全，不会扣知识。');
      }, '序章 · 阿砚提灯引路', '跳过引导');
    }

    function continueAfterMove() {
      stage = 'talk';
      options.showDialogue('阿砚 · 第一步完成', [
        '「很好，你已经走到我身边了。靠近村民后按 E，或点屏幕上的‘交谈’，便能听见他们的故事。」',
        '「现在试着与我交谈。接下来我会请你答一道不计分的题；选错也不会损失知识。」'
      ], function () {
        options.setMode('village');
        options.announce('引导练习 2/3：按 E 或点「交谈」与阿砚说话。');
      }, '序章 · 提灯人等候着', '跳过引导');
    }

    function startQuestion() {
      stage = 'answer';
      var card = options.openOverlay('loadingTutorialQuestion', '准备引导练习', '引导练习 3/3 · 不计分');
      card.appendChild(options.element('p', 'overlay-copy', '正在加载时序题库…'));
      global.FogboundData.loadCategory('c1').then(function (bank) {
        if (options.getMode() !== 'loadingTutorialQuestion') return;
        question = bank[Math.floor(Math.random() * bank.length)];
        card = options.openOverlay('tutorialQuestion', '练习辨认时序', '引导练习 3/3 · 不计分');
        card.appendChild(options.element('p', 'question-sentence', question.sent));
        if (question.cn) {
          card.appendChild(options.element('p', 'question-hint', '（' + question.cn + '）'));
        }
        options.appendTranslationControl(card, question);
        var choices = options.element('div', 'question-options');
        question.opts.forEach(function (option, index) {
          choices.appendChild(options.button((index + 1) + '. ' + option, 'answer-choice',
            function () { finishQuestion(index); }));
        });
        card.appendChild(choices);
        card.appendChild(options.button('跳过这道练习', 'quiet-button overlay-back', finish));
        choices.querySelector('button').focus();
      }).catch(function (error) {
        if (options.getMode() !== 'loadingTutorialQuestion') return;
        card = options.openOverlay('tutorialQuestionError', '题库加载失败', '引导练习 3/3 · 不计分');
        card.appendChild(options.element('p', 'overlay-copy', '无法加载时序题库：' + error.message));
        card.appendChild(options.button('重试加载', 'primary-button dialog-next', startQuestion));
        card.appendChild(options.button('跳过这道练习', 'quiet-button overlay-back', finish));
      });
    }

    function finishQuestion(index) {
      if (options.getMode() !== 'tutorialQuestion' || !question ||
          !Number.isInteger(index) || index < 0 || index >= question.opts.length) return;
      var answeredQuestion = question;
      question = null;
      var correct = index === answeredQuestion.idx;
      var card = options.openOverlay('tutorialResult', correct ? '抓住线索了' : '这正是容易混淆的地方',
        correct ? '答对了 · 不计分' : '没关系 · 不计分');
      card.appendChild(options.element('p', 'question-sentence', answeredQuestion.sent));
      if (answeredQuestion.translation) {
        card.appendChild(options.element('p', 'question-translation', answeredQuestion.translation));
      }
      card.appendChild(options.element('p', correct ? 'result-correct' : 'result-wrong',
        '正确答案：' + answeredQuestion.opts[answeredQuestion.idx]));
      card.appendChild(options.element('p', 'explanation', answeredQuestion.why));
      card.appendChild(options.button('完成引导，回到村庄', 'primary-button dialog-next', finish));
      card.querySelector('button').focus();
    }

    function finish() {
      question = null;
      stage = null;
      options.getSave().tutorialComplete = true;
      options.saveProgress();
      options.setMode('village');
      options.announce('引导完成。阿砚、伊芙、奥伦和米拉都在村庄等你交谈。');
    }

    function cancel() {
      question = null;
      stage = null;
    }

    return {
      show: show,
      continueAfterMove: continueAfterMove,
      startQuestion: startQuestion,
      finishQuestion: finishQuestion,
      finish: finish,
      cancel: cancel,
      getStage: function () { return stage; }
    };
  }

  global.FogboundTutorial = { create: createTutorial };
})(window);
