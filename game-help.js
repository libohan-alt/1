(function (global) {
  'use strict';

  function createHelp(options) {
    var panel = null;
    var returnFocus = null;
    var doc = options.document;
    var element = options.element;
    var button = options.button;

    function renderMarkdown(host, markdown) {
      var currentList = null;
      markdown.split('\n').forEach(function (line) {
        if (!line.trim()) {
          currentList = null;
          return;
        }
        if (line.indexOf('# ') === 0) {
          currentList = null;
          host.appendChild(element('h3', 'help-section-title', line.slice(2)));
          return;
        }
        if (line.indexOf('- ') === 0) {
          if (!currentList) {
            currentList = element('ul', 'help-list');
            host.appendChild(currentList);
          }
          currentList.appendChild(element('li', '', line.slice(2)));
          return;
        }
        currentList = null;
        host.appendChild(element('p', 'help-paragraph', line));
      });
    }

    function show() {
      if (panel) return;
      returnFocus = doc.activeElement;
      panel = element('div', 'help-overlay');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-labelledby', 'help-title');
      var card = element('section', 'help-card');
      var heading = element('h2', 'overlay-title', '雾村冒险说明');
      heading.id = 'help-title';
      card.appendChild(heading);
      var markdown = [
        '# 操作',
        '- 标准/轻松模式用方向键或 WASD 移动；战场中每格消耗 1 点知识。3D 模式用方向键前进、后退和横移，W/S 调整上下视角、A/D 转向。',
        '- Q：原地答题；标准模式答对 +1、答错 -1，轻松模式答对 +2、答错 -1。困难模式村庄中答对两题获得 1 点知识，答错扣 1 点。',
        '- Space：挥剑，消耗 1 点知识；剑弧逐渐扩展，最多覆盖前方两格。',
        '- E：靠近村民交谈；困难模式中村庄每次移动或互动消耗 1 点知识。数字键 1–4：选择答案。',
        '- F1 或 ?：随时打开本说明；Esc：关闭说明。',
        '- 剧情跳转：Ctrl+Shift+F2/F3/F4 分别跳到对应知识之主战败后的剧情；Ctrl+Shift+F5 直接进入全员通关结局。开始冒险后可用。',
        '',
        '# 战斗规则',
        '- 标准模式 boss：每次命中减少 1 HP，命中 20 次击败。轻松模式 boss 生命为 14。',
        '- boss 朝前挥出两格范围的红色剑弧；剑弧完成时命中才会造成伤害。',
        '- 标准模式 boss 每十次攻击发动大招，扣 20 点并召唤小怪；普通攻击扣 5 点。轻松模式每场以 5 点知识开始，答对 +2，普通/大招伤害为 3/10。',
        '- 小怪每次攻击扣 1 点；受到 10 次剑击后消失。',
        '- 困难模式前三关每关同时面对 5 位 boss，终局之战有 15 位 boss；boss 为 50 点生命、每次命中造成 20 点伤害，小怪为 20 点生命、每次命中造成 10 点伤害。每位存活 boss 每分钟召来一只小怪。',
        '- 3D 模式沿用标准模式数值，以 Canvas 绘制第一人称场景；攻击命中后会击退敌人。',
        '- 知识点不足以移动或挥剑时挑战失败；任何行为使知识点跌到 0 以下，也会立即失败。',
        '- 答错扣 1 点；若知识点原本为 0，答错会跌为负数并立即失败。',
        '- 战斗胜利或离开战场时，会显示本局所有已答题目的答案与解析。',
        '',
        '# 地图与进度',
        '- 村庄守夜祠可为下一场战斗储存 3 点护盾；遗迹旁带符号的地砖各有一次效果：+ 回复 2 点知识，◇ 抵消下一次受击的 3 点伤害，! 使下一次受击多损失 2 点知识。',
        '- 蓝色传送门可穿越战场；红色陷阱在标准/轻松模式分别损失 2/1 点知识。建筑与遗迹会阻挡通行。',
        '- 靠近村庄建筑按 E 可互动（完全可选）：钟楼查看进度，祠堂回顾已找回的记忆，庙宇领取一次陷阱护符，集市查看战斗提示，村学可不限次数按主题练习且不计分。',
        '- 在村庄状态菜单可切换难度；切换仅影响之后开始的战斗，标准模式保留原有规则。',
        '- 初始视野为 4 格；每击败一位单体 boss，视野扩大 0.75 格。三位单体 boss 全部击败后，终局之战前迷雾完全散去。',
        '- 先分别击败三位 boss，才会解锁三位 boss 同时归来的综合挑战。',
        '- boss 会寻路、避开陷阱，并尝试躲避玩家的剑弧。',
        '- 通关进度和姓氏保存在本机浏览器；“重新开始”会清除记录。'
      ].join('\n');
      renderMarkdown(card, markdown);
      var closeButton = button('关闭 · Esc', 'primary-button help-close', close);
      card.appendChild(closeButton);
      panel.appendChild(card);
      panel.addEventListener('click', function (event) {
        if (event.target === panel) close();
      });
      doc.body.appendChild(panel);
      closeButton.focus();
    }

    function close() {
      if (!panel) return;
      panel.remove();
      panel = null;
      if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
      else if (options.isGameActive()) options.focusGame();
    }

    return {
      show: show,
      close: close,
      getPanel: function () { return panel; },
      isOpen: function () { return Boolean(panel); }
    };
  }

  global.FogboundHelp = { create: createHelp };
})(window);
