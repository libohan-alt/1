(function (global) {
  'use strict';

/* 雾村冒险 · 结局与重置

      负责石碑结局、回村动作与“重新开始”；绘制、模式切换和本地存档
      分别通过 app.loop / app.hud / app.store 完成。 */

  function createEnding(app) {
    var state = app.store.state;
    var config = app.config;
    var dom = app.dom;

    function showEnding() {
      state.scene = 'village';
      app.village.createVillageMap();
      state.player = { x: 10, y: 7, facing: 'up' };
      state.enemies = [];
      state.knowledge = 0;
      app.hud.setMode('epilogue');
      var card = app.ui.openOverlay('epilogue', '石碑上的姓氏', '终章 · 雾散之后');
      var stone = app.ui.element('div', 'stone-inscription', state.save.surname || '无名');
      card.appendChild(stone);
      var lines = [
        { speaker: '伊芙', text: '「我把那张写满擦痕的纸留在石碑旁。已经完成的事、刚刚发生的事、还没有到来的事——现在我终于知道，记忆可以继续向前。」' },
        { speaker: '奥伦', text: '「钟楼走过了漫长的岁月，也终于等到了重新开始的时刻。for 记下这段时间，since 记下我们从何时不再害怕。」' },
        { speaker: '米拉', text: '「湖边的船回来了。我哥哥也回来了。原来一段旅程结束后，仍然可以带着新的故事重新出发。」' },
        { speaker: '阿砚', text: '「石碑上的姓氏属于你，也属于所有曾在雾中彼此等待的人。村庄会记得：愿意倾听、愿意学习的人，总能为别人点亮一盏灯。」' }
      ];
      var lineIndex = 0;
      var dialoguePanel = app.dialogueUi.createPanel(lines[0].speaker, lines[0].text);
      var nextLine = app.ui.button('继续', 'primary-button dialog-next', advanceEpilogue);
      dialoguePanel.setAttribute('aria-live', 'polite');
      card.appendChild(dialoguePanel);
      card.appendChild(nextLine);
      nextLine.focus();
      app.loop.draw();

      function advanceEpilogue() {
        if (lineIndex + 1 < lines.length) {
          lineIndex++;
          nextLine.disabled = true;
          app.dialogueUi.transitionPanel(dialoguePanel, lines[lineIndex].speaker, lines[lineIndex].text, function () {
            nextLine.disabled = false;
            nextLine.focus();
          });
          return;
        }
        nextLine.remove();
        card.appendChild(app.ui.element('p', 'ending-tagline', '下一步，敬请期待'));
        var actions = app.ui.element('div', 'epilogue-actions');
        actions.appendChild(app.ui.button('回村看看', 'primary-button', returnToVillage));
        var restart = app.ui.button('重新开始故事', 'quiet-button overlay-back', resetAdventure);
        actions.appendChild(restart);
        card.appendChild(actions);
        actions.firstChild.focus();
        app.hud.announce('大结局：' + state.save.surname + ' 姓氏被刻在石碑上。');
      }

      function returnToVillage() {
        state.scene = 'village';
        app.village.createVillageMap();
        state.player = { x: 2, y: 7, facing: 'right' };
        state.enemies = [];
        state.battleBosses = [];
        state.runner = null;
        dom.chapterTitle.textContent = '雾村 · 黎明之后';
        app.hud.updateSightLabel();
        app.hud.setMode('village');
        app.loop.draw();
        app.hud.announce('你回到了雾村。村民们在新立的石碑旁迎接你。');
      }
    }

    function resetAdventure() {
      if (!window.confirm('重新开始会清除已击败的 boss 记录，确定继续吗？')) return;
      try {
        localStorage.removeItem(config.SAVE_KEY);
      } catch (error) {
        console.error('无法清除冒险存档：', error);
        dom.saveNote.textContent = '清档失败：浏览器存储不可用';
        app.hud.announce('无法清除存档，请检查浏览器存储权限。');
        return;
      }
      state.save = app.store.defaultSave();
      state.knowledge = 0;
      state.hardCorrectAnswers = 0;
      state.enemies = [];
      state.battleBosses = [];
      dom.intro.hidden = false;
      dom.adventure.hidden = true;
      app.loop.stopAnimationLoop();
      dom.overlay.hidden = true;
      dom.overlay.textContent = '';
      state.mode = 'intro';
      document.body.dataset.difficulty = 'standard';
      Array.prototype.forEach.call(
        dom.nameForm.querySelectorAll('input[name="difficulty"]'),
        function (input) { input.checked = input.value === 'standard'; }
      );
      dom.surnameInput.value = '';
      dom.surnameInput.focus();
      document.body.dataset.mode = 'intro';
    }

    return {
      showEnding: showEnding,
      resetAdventure: resetAdventure
    };
  }

  global.FogboundEnding = { create: createEnding };
})(window);
