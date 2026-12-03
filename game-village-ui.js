(function (global) {
  'use strict';

  function createVillageUi(options) {
    var activeQuestion = null;
    var activeCategory = null;

    function showPanel(title, eyebrow, paragraphs) {
      var card = options.openOverlay('villageBuilding', title, eyebrow);
      paragraphs.forEach(function (text) {
        card.appendChild(options.element('p', 'overlay-copy', text));
      });
      card.appendChild(options.button('回到村庄', 'primary-button overlay-back', function () {
        options.setMode('village');
        options.draw();
      }));
      card.querySelector('button').focus();
    }

    function interactWithBuilding(building) {
      var save = options.getSave();
      var bosses = options.bosses;
      if (building.interaction === 'shrine') {
        if (options.isVillageBlessingClaimed()) {
          options.announce('守夜祠的祝福已领取：下一场战斗获得 3 点护盾。');
        } else {
          options.activateBuildingEffect(building.effect.x, building.effect.y);
        }
        options.updateHud();
        return;
      }

      if (building.interaction === 'clocktower') {
        var progress = bosses.map(function (boss) {
          return (save.defeated.includes(boss.id) ? '✓ ' : '○ ') + boss.name +
            ' · ' + boss.title;
        });
        showPanel('钟楼', '齿轮与钟声', [
          '钟摆记录着雾村的旅程。你已击败 ' + save.defeated.length + ' / ' +
            bosses.length + ' 位知识之主。',
          progress.join('　　'),
          save.comprehensiveDefeated
            ? '终局之战已经结束，钟声终于回到正拍。'
            : save.defeated.length === bosses.length
              ? '三道迷雾已经散去；钟楼为最后的试炼鸣响。'
              : '尚未完成的试炼仍在迷雾深处等待。'
        ]);
        return;
      }

      if (building.interaction === 'ancestralHall') {
        var recovered = bosses.filter(function (boss) { return save.defeated.includes(boss.id); });
        showPanel('祠堂', '村民留下的记忆', recovered.length
          ? recovered.map(function (boss) { return boss.aftermath; })
          : ['灯火安静地映着空白的木牌。找回村民的故事后，它们会在此留下记忆。']);
        return;
      }

      if (building.interaction === 'temple') {
        if (options.hasNextBattleTrapWard()) {
          showPanel('庙宇', '石像守护', [
            '护符已经点亮。下一场战斗中，它会抵消你踩中的第一次陷阱伤害。'
          ]);
        } else {
          options.setNextBattleTrapWard(true);
          save.templeTrapWard = true;
          options.saveProgress();
          options.announce('你在庙宇领受了护符：下一场战斗可抵消一次陷阱伤害。');
          options.updateHud();
          showPanel('庙宇', '石像守护', [
            '古老的石像泛起微光。护符已为你备好，将在下一场战斗中抵消第一次陷阱伤害。'
          ]);
        }
        return;
      }

      if (building.interaction === 'market') {
        showPanel('集市', '旅人的战斗札记', [
          '答题可以补充知识；移动与挥剑都会消耗知识，出发前先积攒一些。',
          '敌人挥出红色剑弧时观察方向，及时离开弧线；蓝色传送门可以迅速穿越战场。',
          '守夜祠的护盾、庙宇的陷阱护符和战场遗迹都能帮你化解危机。'
        ]);
        return;
      }

      if (building.interaction === 'school') {
        showSchoolTopics();
        return;
      }

      if (building.interaction === 'memorial') {
        showPanel('村庄纪念碑', '雾散之后', [
          save.comprehensiveDefeated
            ? '石面刻着「' + (save.surname || '无名') + '」。这是村民为守护雾村的旅人留下的铭文。'
            : '这块石碑等待着一个名字。完成终局之战后，村民才会将你的姓氏刻在石面上。'
        ]);
      }
    }

    function showSchoolTopics() {
      var card = options.openOverlay('schoolTopics', '村学', '选一门语法课 · 不计分');
      card.appendChild(options.element('p', 'overlay-copy',
        '选择想练习的主题。答题没有次数限制，也不会改变战斗知识点或通关进度。'));
      [
        { id: 'c1', title: 'Already / Just / Yet' },
        { id: 'c2', title: 'For / Since' },
        { id: 'c3', title: 'Been to / Gone to' }
      ].forEach(function (topic) {
        card.appendChild(options.button(topic.title, 'challenge-choice', function () {
          loadSchoolQuestion(topic.id);
        }));
      });
      card.appendChild(options.button('回到村庄', 'quiet-button overlay-back', function () {
        options.setMode('village');
        options.draw();
      }));
      card.querySelector('button').focus();
    }

    function loadSchoolQuestion(category) {
      activeCategory = category;
      activeQuestion = null;
      var card = options.openOverlay('schoolLoading', '村学', '正在取出练习题');
      card.appendChild(options.element('p', 'overlay-copy', '题库只在选择该主题后载入。'));
      card.appendChild(options.button('返回选课', 'quiet-button overlay-back', showSchoolTopics));
      global.FogboundData.loadCategory(category).then(function (bank) {
        if (options.getMode() !== 'schoolLoading') return;
        activeQuestion = {
          category: category,
          question: bank[Math.floor(Math.random() * bank.length)]
        };
        renderSchoolQuestion();
      }).catch(function (error) {
        if (options.getMode() !== 'schoolLoading') return;
        card = options.openOverlay('schoolError', '题库暂不可用', '村学');
        card.appendChild(options.element('p', 'overlay-copy', '加载练习题失败：' + error.message));
        card.appendChild(options.button('重试', 'primary-button', function () {
          loadSchoolQuestion(category);
        }));
        card.appendChild(options.button('返回选课', 'quiet-button overlay-back', showSchoolTopics));
        card.querySelector('button').focus();
      });
    }

    function renderSchoolQuestion() {
      var question = activeQuestion.question;
      var card = options.openOverlay('schoolQuestion', '村学', '不限次数 · 不计分');
      var sentence = options.element('p', 'question-sentence');
      var blank = question.sent.indexOf('___');
      if (blank < 0) sentence.textContent = question.sent;
      else {
        sentence.appendChild(document.createTextNode(question.sent.slice(0, blank)));
        sentence.appendChild(options.element('strong', 'question-blank', '___'));
        sentence.appendChild(document.createTextNode(question.sent.slice(blank + 3)));
      }
      card.appendChild(sentence);
      if (question.cn) card.appendChild(options.element('p', 'question-hint', '（' + question.cn + '）'));
      options.appendTranslationControl(card, question);
      var choices = options.element('div', 'question-options');
      question.opts.forEach(function (option, index) {
        choices.appendChild(options.button((index + 1) + '. ' + option, 'answer-choice', function () {
          answerSchoolQuestion(index);
        }));
      });
      card.appendChild(choices);
      card.appendChild(options.button('结束练习', 'quiet-button overlay-back', function () {
        activeQuestion = null;
        options.setMode('village');
        options.draw();
      }));
      choices.querySelector('button').focus();
    }

    function answerSchoolQuestion(index) {
      if (options.getMode() !== 'schoolQuestion' || !activeQuestion) return;
      var item = activeQuestion.question;
      activeCategory = activeQuestion.category;
      if (!Number.isInteger(index) || index < 0 || index >= item.opts.length) return;
      var correct = index === item.idx;
      activeQuestion = null;
      var card = options.openOverlay('schoolAnswer', correct ? '答对了' : '再记一遍', '村学 · 练习不计分');
      card.appendChild(options.element('p', 'question-sentence', item.sent));
      card.appendChild(options.element('p', correct ? 'result-correct' : 'result-wrong',
        (correct ? '答对了。' : '你的选择：' + item.opts[index] + '。') +
          '正确答案：' + item.opts[item.idx]));
      if (item.translation) {
        card.appendChild(options.element('p', 'question-translation', item.translation));
      }
      card.appendChild(options.element('p', 'explanation', item.why));
      card.appendChild(options.button('再练一题', 'primary-button', function () {
        loadSchoolQuestion(activeCategory);
      }));
      card.appendChild(options.button('换个主题', 'quiet-button', showSchoolTopics));
      card.appendChild(options.button('结束练习', 'quiet-button overlay-back', function () {
        options.setMode('village');
        options.draw();
      }));
      card.querySelector('button').focus();
    }

    return {
      showPanel: showPanel,
      interactWithBuilding: interactWithBuilding,
      showSchoolTopics: showSchoolTopics,
      loadSchoolQuestion: loadSchoolQuestion,
      renderSchoolQuestion: renderSchoolQuestion,
      answerSchoolQuestion: answerSchoolQuestion
    };
  }

  global.FogboundVillageUi = { create: createVillageUi };
})(window);
