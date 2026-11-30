(function () {
  'use strict';

  var SAVE_KEY = 'fogbound-english-king-v1';
  var TILE = 40;
  var COLS = 22;
  var ROWS = 15;
  var BASE_FOG_RADIUS = 4;
  var FOG_RADIUS_PER_BOSS = 0.75;
  var BOSSES = [
    { id: 'c1', title: 'Already / Just / Yet', name: '时序之主', color: '#b04e52',
      arrival: '雾林深处，旧钟忽然倒着敲响。时序之主问：「你能分清已经、刚刚与尚未吗？时间不会替犹豫的人停步。」',
      aftermath: '第一声钟响终于回到正拍。伊芙望着重新亮起的灯火：「原来已经发生、刚刚发生、还没有发生，各有自己的位置。雾也记住了这个次序。」' },
    { id: 'c2', title: 'For / Since', name: '岁月之主', color: '#8a79a8',
      arrival: '钟楼的长针停在半空。岁月之主从齿轮间现身：「你说了多久，还是从何时开始？若把长度和起点混为一谈，整座钟楼都会失去方向。」',
      aftermath: '钟摆重新落下。奥伦轻轻数着节拍：「for 量出一段路有多长，since 标记从哪一刻启程。原来时间也能被说清楚。」' },
    { id: 'c3', title: 'Been to / Gone to', name: '归途之主', color: '#4e8190',
      arrival: '黑湖上没有倒影，只有一条迟迟不归的船。归途之主问：「若有人去了远方，你如何知道他已经回来，还是仍在路上？」',
      aftermath: '湖面映出岸边的灯。米拉终于笑了：「been to 讲的是走过又归来的经历；gone to 仍留着一段未完成的路。谢谢你替归途找回了名字。」' }
  ];
  var DIRECTIONS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };
  var VILLAGE_NPCS = [
    { id: 'mentor', x: 4, y: 7, name: '阿砚', color: '#c18e68',
      lines: ['「先别急着踏进雾里。我叫阿砚，守着村口这盏灯。每个来帮忙的人，都该先知道脚下的路和手里的选择。」',
        '「记住：知识可以照亮路，也会被每一步和每一剑消耗。答题不是考试的终点，而是你在迷宫里继续前行的火种。」',
        '「若你忘了按键、想重听说明，随时回来找我，或打开村庄状态里的‘重看新手指引’。准备好后，我再告诉你大家各自守着怎样的故事。」'] },
    { id: 'c1', x: 6, y: 5, name: '伊芙', color: '#9babb0',
      lines: ['伊芙把一张写满擦痕的纸递给你：「我总在 already、just 和 yet 之间犹豫。已经、刚刚、还没有——它们只差一点，写错了，整段记忆就像被雾吞掉。」',
        '「时序之主住在雾林深处。他把村里的钟拨乱了。若你愿意，请替我找回事情发生的先后。」',
        '她又补上一句：「若你已经听过我的故事，也可以直接去挑战；我会在你归来时等你。」'],
      recovery: '伊芙把新写好的句子钉在纸上：「我终于懂了，already 说事情早已完成，just 是刚刚发生，yet 则留给还没完成的事。记忆不再被挤在同一刻里。」' },
    { id: 'c2', x: 15, y: 5, name: '奥伦', color: '#a9a08c',
      lines: ['奥伦守着停摆的钟楼：「我在这里住了十年，钟却像是昨天才停下。for 和 since 把长度与起点搅在一起，我越想越分不清。」',
        '「岁月之主藏在旧钟楼下。请帮我找回那段持续的时间，也找回钟声开始的那一刻。」',
        '「不必赶路。若知识不够，就先答题，再决定走多远。」'],
      recovery: '奥伦重新校准钟摆：「for three years 说的是持续多久，since 2020 标出从何时开始。长度和起点各有位置，钟声总算走对了拍子。」' },
    { id: 'c3', x: 10, y: 11, name: '米拉', color: '#a49bb4',
      lines: ['米拉望向黑湖：「我哥哥去了远方。信上写着 gone to，可我不知道他还在路上，还是已经回来了。一个词，竟能让等待变得这么长。」',
        '「归途之主守在湖的另一边。请替我辨清离开与归来——也许答案会让这条路不再那么冷。」',
        '她把一枚旧船票交给你：「无论结果如何，请把它带回来。」'],
      recovery: '米拉把船票收进口袋：「been to 讲已经去过、也回来了；gone to 说明人还在远方。哥哥终于回家，我也能把等待放下了。」' }
  ];

  var canvas = document.getElementById('world');
  var ctx = canvas.getContext && canvas.getContext('2d');
  var canvasFallback = document.getElementById('canvas-fallback');
  if (!ctx) {
    canvas.hidden = true;
    canvasFallback.hidden = false;
    document.querySelector('.touch-controls').hidden = true;
  }
  var overlay = document.createElement('div');
  overlay.className = 'game-overlay';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  document.querySelector('.game-frame').appendChild(overlay);

  var intro = document.getElementById('intro-panel');
  var adventure = document.getElementById('adventure');
  var nameForm = document.getElementById('name-form');
  var surnameInput = document.getElementById('surname');
  var chapterLabel = document.getElementById('chapter-label');
  var chapterTitle = document.getElementById('chapter-title');
  var hudName = document.getElementById('hud-name');
  var knowledgeCount = document.getElementById('knowledge-count');
  var bossProgress = document.getElementById('boss-progress');
  var enemyStatus = document.getElementById('enemy-status');
  var saveNote = document.getElementById('save-note');
  var leaveBattleAction = document.getElementById('leave-battle-action');
  var comprehensivePracticeLink = document.getElementById('comprehensive-practice-link');
  var difficultyToggle = document.getElementById('difficulty-toggle');
  var accessibleStatus = document.getElementById('accessible-status');
  var accessibleEvent = document.getElementById('accessible-event');
  var readMapStatus = document.getElementById('read-map-status');
  var tutorialReplay = document.getElementById('tutorial-replay');
  var helpPanel = null;
  var helpReturnFocus = null;
  var tutorialStage = null;
  var tutorialQuestion = null;

  var save = loadSave();
  var mode = 'intro';
  var scene = 'village';
  var player = { x: 2, y: 7, facing: 'right' };
  var knowledge = 0;
  var battleBosses = [];
  var enemies = [];
  var traps = [];
  var portals = [];
  var walls = new Set();
  var buildings = [];
  var usedBuildingEffects = new Set();
  var buildingBuffs = { shield: 0, exposed: 0 };
  var nextBattleShield = 0;
  var villageBlessingClaimed = false;
  var runner = null;
  var eventLog = document.getElementById('event-log');
  var questionPools = {};
  var activeQuestion = null;
  var battleLog = [];
  var swordEffects = [];
  var lastPlayerAttack = 0;
  var battlePauseAt = null;
  var frameTime = 0;
  var lastFrame = 0;
  var heldMovement = null;
  var movementRepeatTimer = null;
  var viewportWidth = window.innerWidth;
  var viewportHeight = window.innerHeight;
  var pixelRatio = 1;
  var tileScale = 1;

  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return { surname: '', defeated: [], bossDefeats: 0, comprehensiveDefeated: false, difficulty: 'standard' };
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') data = {};
      var defeated = Array.isArray(data.defeated)
        ? data.defeated.filter(function (id) { return BOSSES.some(function (boss) { return boss.id === id; }); })
        : [];
      return {
        surname: typeof data.surname === 'string' ? data.surname.slice(0, 16) : '',
        defeated: defeated,
        bossDefeats: Number.isInteger(data.bossDefeats) && data.bossDefeats >= 0
          ? data.bossDefeats
          : defeated.length,
        comprehensiveDefeated: data.comprehensiveDefeated === true,
        difficulty: data.difficulty === 'easy' ? 'easy' : 'standard'
      };
    } catch (error) {
      console.error('无法读取冒险存档：', error);
      return { surname: '', defeated: [], bossDefeats: 0, comprehensiveDefeated: false, difficulty: 'standard' };
    }
  }

  function drawBuildingEffects() {
    buildings.forEach(function (building) {
      var effect = building.effect;
      if (!effect || (effect.kind === 'blessing' && villageBlessingClaimed) ||
          (effect.kind !== 'blessing' && usedBuildingEffects.has(effect.name))) return;
      var x = (effect.x + 0.5) * TILE;
      var y = (effect.y + 0.5) * TILE;
      ctx.save();
      ctx.fillStyle = effect.kind === 'exposed' ? 'rgba(177, 82, 86, .22)' : 'rgba(118, 177, 185, .2)';
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = effect.kind === 'exposed' ? '#c87878' : '#9bc4c8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = effect.kind === 'exposed' ? '#e5a19b' : '#d4e4dc';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(effect.icon, x, y);
      ctx.restore();
    });
  }

  function updateSightLabel() {
    chapterLabel.textContent = (scene === 'arena' ? '试炼' : '雾村') +
      (hasClearedFog()
        ? ' · 迷雾已散'
        : ' · 视野 +' + (save.bossDefeats * FOG_RADIUS_PER_BOSS).toFixed(2) + ' 格');
  }

  function hasClearedFog() {
    return BOSSES.every(function (boss) { return save.defeated.includes(boss.id); });
  }

  function saveProgress() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
      saveNote.textContent = '进度保存在此浏览器';
    } catch (error) {
      console.error('无法保存冒险进度：', error);
      saveNote.textContent = '存档失败：浏览器存储不可用';
      announce('无法保存进度，请检查浏览器存储权限。');
    }
  }

  function isEasyMode() {
    return save.difficulty === 'easy';
  }

  function updateDifficultyControl() {
    difficultyToggle.textContent = '当前难度：' + (isEasyMode() ? '轻松' : '标准') + '（点击切换）';
    difficultyToggle.setAttribute('aria-pressed', String(isEasyMode()));
  }

  function toggleDifficulty() {
    if (mode !== 'village') {
      announce('请回到村庄后再切换冒险难度。');
      return;
    }
    save.difficulty = isEasyMode() ? 'standard' : 'easy';
    saveProgress();
    updateDifficultyControl();
    announce(isEasyMode()
      ? '已切换为轻松模式：每场战斗以 5 点知识开始，答对获得 2 点，boss 更耐心且较弱。'
      : '已切换为标准模式：恢复原有战斗规则。');
    updateHud();
  }

  function announce(message) {
    eventLog.textContent = message;
    accessibleEvent.textContent = message;
  }

  function updateAccessibleStatus() {
    var status = scene === 'village' ? '雾村' : '迷宫试炼';
    var parts = [status + '。当前位置：第 ' + (player.x + 1) + ' 列，第 ' + (player.y + 1) + ' 行。'];
    if (scene === 'village') {
      var nearby = closestNpc();
      if (nearby) {
        parts.push('附近是' + nearby.npc.name + '，距离 ' + nearby.distance +
          ' 格，可按 E 或点交谈。');
      } else {
        var nearest = VILLAGE_NPCS.map(function (npc) {
          var dx = npc.x - player.x;
          var dy = npc.y - player.y;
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
      if (nextBattleShield) parts.push('守夜护盾 ' + nextBattleShield + ' 点。');
    } else {
      var living = enemies.filter(function (enemy) { return enemy.alive; });
      parts.push(living.length
        ? '尚有 ' + living.length + ' 名敌人：' + living.map(function (enemy) {
          return enemy.name + '，' + enemy.hp + ' 点生命';
        }).join('；') + '。'
        : '战场已肃清。');
      var nearbyTrap = traps.filter(function (trap) {
        return Math.abs(trap.x - player.x) + Math.abs(trap.y - player.y) <= 1;
      })[0];
      if (nearbyTrap) parts.push('附近有' + nearbyTrap.label + '陷阱，踩中会损失 ' +
        (isEasyMode() ? 1 : 2) + ' 点知识。');
      var nearbyEffect = buildings.filter(function (building) {
        return building.effect && !usedBuildingEffects.has(building.effect.name) &&
          Math.abs(building.effect.x - player.x) + Math.abs(building.effect.y - player.y) <= 2;
      })[0];
      if (nearbyEffect) parts.push('附近是' + nearbyEffect.effect.name + '，' + nearbyEffect.effect.description);
      var nearbyPortal = portals.filter(function (portal) {
        return Math.abs(portal.x - player.x) + Math.abs(portal.y - player.y) <= 1;
      })[0];
      if (nearbyPortal) parts.push('身边有蓝色传送门，可通往迷宫另一端。');
      if (buildingBuffs.shield > 0) parts.push('护盾 ' + buildingBuffs.shield + ' 点。');
      if (buildingBuffs.exposed > 0) parts.push('易伤效果会使下一次受击额外损失 ' + buildingBuffs.exposed + ' 点。');
      parts.push('按 Q 答题积攒知识；移动和挥剑各消耗 1 点。');
    }
    parts.push('当前知识点 ' + knowledge + '。');
    accessibleStatus.textContent = parts.join('');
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
    mode = next;
    overlay.hidden = true;
    overlay.textContent = '';
    document.body.dataset.mode = next;
    leaveBattleAction.hidden = next !== 'battle';
    updateHud();
    if ((next === 'village' || next === 'battle') && !canvas.hidden) canvas.focus();
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(label, className, action) {
    var node = element('button', className || 'dialog-button', label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function appendTranslationControl(host, question) {
    if (!question.translation) return;
    var translation = element('p', 'question-translation', question.translation);
    translation.hidden = true;
    var toggle = button('显示中文翻译', 'quiet-button translation-toggle', function () {
      translation.hidden = !translation.hidden;
      toggle.setAttribute('aria-expanded', String(!translation.hidden));
      toggle.textContent = translation.hidden ? '显示中文翻译' : '隐藏中文翻译';
    });
    toggle.setAttribute('aria-expanded', 'false');
    host.appendChild(toggle);
    host.appendChild(translation);
  }

  function openOverlay(nextMode, title, eyebrow) {
    mode = nextMode;
    document.body.dataset.mode = nextMode;
    overlay.textContent = '';
    overlay.hidden = false;
    var card = element('div', 'overlay-card');
    if (eyebrow) card.appendChild(element('p', 'eyebrow', eyebrow));
    if (title) {
      var heading = element('h2', 'overlay-title', title);
      heading.id = 'overlay-heading';
      card.appendChild(heading);
      overlay.setAttribute('aria-labelledby', 'overlay-heading');
    }
    overlay.appendChild(card);
    return card;
  }

  function dialogueEntries(lines, title) {
    var names = ['阿砚', '伊芙', '奥伦', '米拉', '时序之主', '岁月之主', '归途之主'];
    var currentSpeaker = names.filter(function (name) {
      return title && title.indexOf(name) >= 0;
    })[0] || '';
    var entries = [];

    function findSpeaker(text) {
      return names.filter(function (name) {
        return text.indexOf(name) >= 0;
      }).sort(function (first, second) {
        return second.length - first.length;
      })[0] || '';
    }

    lines.forEach(function (line) {
      var match = line.match(/^(.*?)[「『“"]([\s\S]*?)[」』”"](.*)$/);
      if (!match) {
        entries.push({ speaker: '', text: line });
        return;
      }

      var narration = match[1].trim();
      var speaker = findSpeaker(narration) || currentSpeaker || '人物';
      if (narration) entries.push({ speaker: '', text: narration });
      entries.push({ speaker: speaker, text: match[2] });
      currentSpeaker = speaker;
      if (match[3].trim()) {
        entries.push({ speaker: '', text: match[3].trim() });
      }
    });

    return entries;
  }

  function createDialoguePanel(speaker, text) {
    var panel = element('div', 'dialogue-panel dialogue-enter');
    if (speaker) panel.appendChild(element('h3', 'dialogue-speaker', speaker));
    panel.appendChild(element('p', 'dialogue-line', text));
    return panel;
  }

  function transitionDialoguePanel(panel, speaker, text, onComplete) {
    panel.classList.remove('dialogue-enter');
    panel.classList.add('dialogue-exit');
    setTimeout(function () {
      var children = [];
      if (speaker) children.push(element('h3', 'dialogue-speaker', speaker));
      children.push(element('p', 'dialogue-line', text));
      panel.replaceChildren.apply(panel, children);
      panel.classList.remove('dialogue-exit');
      void panel.offsetWidth;
      panel.classList.add('dialogue-enter');
      setTimeout(onComplete, 260);
    }, 190);
  }

  function showDialogue(title, lines, onComplete, eyebrow, leaveLabel, quickAction) {
    var card = openOverlay('dialogue', title, eyebrow || '雾中的声音');
    var entries = dialogueEntries(lines, title);
    var lineIndex = 0;
    var transitioning = false;
    var firstEntry = entries[0] || { speaker: '', text: '' };
    var panel = createDialoguePanel(firstEntry.speaker, firstEntry.text);
    var actions = element('div', 'dialogue-actions');
    var nextButton = button('继续 · Enter', 'primary-button dialog-next', advance);
    var leaveButton = button(leaveLabel || '暂时离开', 'quiet-button dialogue-leave', leaveDialogue);
    panel.setAttribute('aria-live', 'polite');
    card.appendChild(panel);
    actions.appendChild(nextButton);
    if (quickAction) {
      actions.appendChild(button(quickAction.label, 'quiet-button dialogue-quick-action', quickAction.action));
    }
    actions.appendChild(leaveButton);
    card.appendChild(actions);
    nextButton.focus();

    function leaveDialogue() {
      if (tutorialStage) {
        tutorialStage = null;
        tutorialQuestion = null;
      }
      setMode('village');
      draw();
      announce('你暂时结束了交谈。雾仍笼罩着村庄，村民还在等候。');
    }

    function advance() {
      if (transitioning) return;
      lineIndex++;
      if (lineIndex >= entries.length) {
        if (onComplete) onComplete();
        return;
      }
      transitioning = true;
      nextButton.disabled = true;
      transitionDialoguePanel(panel, entries[lineIndex].speaker, entries[lineIndex].text, function () {
        transitioning = false;
        nextButton.disabled = false;
        nextButton.focus();
      });
    }
  }

  function village() {
    scene = 'village';
    player = { x: 2, y: 7, facing: 'right' };
    knowledge = isEasyMode() ? 5 : 0;
    buildingBuffs = { shield: 0, exposed: 0 };
    nextBattleShield = 0;
    villageBlessingClaimed = false;
    usedBuildingEffects.clear();
    battleBosses = [];
    enemies = [];
    traps = [];
    portals = [];
    runner = null;
    createVillageMap();
    setMode('village');
    updateSightLabel();
    chapterTitle.textContent = '村口的低语';
    updateHud();
    draw();
  }

  function activateBuildingEffect(x, y) {
    var building = buildings.filter(function (item) {
      return item.effect && item.effect.x === x && item.effect.y === y;
    })[0];
    if (!building) return;
    var effect = building.effect;
    if (effect.kind === 'blessing') {
      if (mode !== 'village' || villageBlessingClaimed) return;
      villageBlessingClaimed = true;
      nextBattleShield = 3;
    } else {
      if (mode !== 'battle' || usedBuildingEffects.has(effect.name)) return;
      usedBuildingEffects.add(effect.name);
      if (effect.kind === 'knowledge') knowledge += 2;
      else if (effect.kind === 'shield') buildingBuffs.shield = 3;
      else if (effect.kind === 'exposed') buildingBuffs.exposed = 2;
    }
    announce(effect.name + '：' + effect.description);
    updateHud();
  }

  function startVillageStory() {
    village();
    showDialogue('村民的请求', [
      '长夜垂落，雾村只剩几盏将熄的灯。你踏过霜草而来，三道叹息穿雾而至。伊芙的记忆、奥伦的钟声、米拉的归途，都被雾藏了起来。',
      '村口的老人阿砚提灯迎上前来：「三位知识之主又醒了。他们偷走的不只是路，也是村民说清心事的勇气。先听我讲讲这场冒险，再决定如何走进雾里。」',
      '「我会把路上的规矩一件件告诉你。若你已经熟悉，也可以跳过；往后想重听，村庄状态里还有一盏指引灯。」'
    ], function () {
      showTutorial();
    }, '序章 · 雾从长夜来');
  }

  function showTutorial() {
    tutorialStage = 'move';
    showDialogue('阿砚的引路课', [
      '「先学会在村里走路。电脑可用方向键或 WASD；手机请横屏，再按住屏幕方向键。靠近村民后按 E，或点‘交谈’听故事。」',
      '「进入试炼后，Q 原地答题、数字键 1–4 选择，答对积攒知识；Space 挥剑，每次移动和挥剑都消耗 1 点知识。剑弧会向前扩展。」',
      '「标准模式保留原有挑战：每局从 0 点知识开始，答对 +1，答错 -1；轻松模式每局从 5 点开始，答对 +2，敌人与陷阱伤害较低。可在村庄状态菜单切换，离开后生效。」',
      '「留意状态菜单中的敌人生命、护盾和易伤；读屏用户可按‘朗读地图与状态’获知位置、附近人物与敌人，事件会自动播报。弹窗可用 Tab 循环焦点，Esc 关闭说明，F1 或 ? 随时重开说明。」',
      '「地图也可用触屏方向键与动作按钮操作；地图若无法显示，独立练习仍可使用。眼前这条村路没有敌人，也不会消耗知识。」',
      '「现在向右走一步到我身边，完成后再与我交谈，最后试答一道不计分的语法题。随时可以跳过；也可从状态菜单重看引导。」'
    ], function () {
      setMode('village');
      announce('引导练习 1/3：向右走一步靠近阿砚。村庄移动安全，不会扣知识。');
    }, '序章 · 阿砚提灯引路', '跳过引导');
  }

  function continueTutorialAfterMove() {
    tutorialStage = 'talk';
    showDialogue('阿砚 · 第一步完成', [
      '「很好，你已经走到我身边了。靠近村民后按 E，或点屏幕上的‘交谈’，便能听见他们的故事。」',
      '「现在试着与我交谈。接下来我会请你答一道不计分的题；选错也不会损失知识。」'
    ], function () {
      setMode('village');
      announce('引导练习 2/3：按 E 或点「交谈」与阿砚说话。');
    }, '序章 · 提灯人等候着', '跳过引导');
  }

  function startTutorialQuestion() {
    tutorialStage = 'answer';
    var card = openOverlay('loadingTutorialQuestion', '准备引导练习', '引导练习 3/3 · 不计分');
    card.appendChild(element('p', 'overlay-copy', '正在加载时序题库…'));
    window.FogboundData.loadCategory('c1').then(function (bank) {
      if (mode !== 'loadingTutorialQuestion') return;
      tutorialQuestion = bank[Math.floor(Math.random() * bank.length)];
      card = openOverlay('tutorialQuestion', '练习辨认时序', '引导练习 3/3 · 不计分');
      card.appendChild(element('p', 'question-sentence', tutorialQuestion.sent));
      if (tutorialQuestion.cn) card.appendChild(element('p', 'question-hint', '（' + tutorialQuestion.cn + '）'));
      appendTranslationControl(card, tutorialQuestion);
      var options = element('div', 'question-options');
      tutorialQuestion.opts.forEach(function (option, index) {
        options.appendChild(button((index + 1) + '. ' + option, 'answer-choice', function () {
          finishTutorialQuestion(index);
        }));
      });
      card.appendChild(options);
      card.appendChild(button('跳过这道练习', 'quiet-button overlay-back', finishTutorial));
      options.querySelector('button').focus();
    }).catch(function (error) {
      if (mode !== 'loadingTutorialQuestion') return;
      card = openOverlay('tutorialQuestionError', '题库加载失败', '引导练习 3/3 · 不计分');
      card.appendChild(element('p', 'overlay-copy', '无法加载时序题库：' + error.message));
      card.appendChild(button('重试加载', 'primary-button dialog-next', startTutorialQuestion));
      card.appendChild(button('跳过这道练习', 'quiet-button overlay-back', finishTutorial));
    });
  }

  function finishTutorialQuestion(index) {
    if (mode !== 'tutorialQuestion' || !tutorialQuestion ||
        !Number.isInteger(index) || index < 0 || index >= tutorialQuestion.opts.length) return;
    var question = tutorialQuestion;
    tutorialQuestion = null;
    var correct = index === question.idx;
    var card = openOverlay('tutorialResult', correct ? '抓住线索了' : '这正是容易混淆的地方',
      correct ? '答对了 · 不计分' : '没关系 · 不计分');
    card.appendChild(element('p', 'question-sentence', question.sent));
    if (question.translation) card.appendChild(element('p', 'question-translation', question.translation));
    card.appendChild(element('p', correct ? 'result-correct' : 'result-wrong',
      '正确答案：' + question.opts[question.idx]));
    card.appendChild(element('p', 'explanation', question.why));
    card.appendChild(button('完成引导，回到村庄', 'primary-button dialog-next', finishTutorial));
    card.querySelector('button').focus();
  }

  function finishTutorial() {
    tutorialQuestion = null;
    tutorialStage = null;
    setMode('village');
    announce('引导完成。阿砚、伊芙、奥伦和米拉都在村庄等你交谈。');
  }

  function createVillageMap() {
    walls = new Set();
    buildings = [];
    addBoundaryWalls();
    if (hasClearedFog()) walls.add(key(2, 5));
    addBuilding(2, 2, 2, 2, 'village', {
      x: 2, y: 4, name: '守夜祠', icon: '+', kind: 'blessing',
      description: '领取守夜祝福：下一场战斗获得 3 点护盾。'
    }, '守夜祠');
    addBuilding(8, 2, 2, 2, 'clocktower', null, '钟楼');
    addBuilding(13, 2, 2, 2, 'hall', null, '祠堂');
    addBuilding(18, 2, 2, 2, 'temple', null, '庙宇');
    addBuilding(5, 9, 3, 2, 'market', null, '集市');
    addBuilding(14, 9, 3, 2, 'school', null, '村学');
    [
      [4, 3], [4, 4], [4, 5], [4, 6],
      [8, 3], [8, 4], [8, 5], [8, 6],
      [12, 3], [12, 4], [12, 5], [12, 6],
      [17, 3], [17, 4], [17, 5], [17, 6],
      [5, 9], [6, 9], [7, 9], [8, 9],
      [13, 9], [14, 9], [15, 9], [16, 9]
    ].forEach(function (point) { walls.add(key(point[0], point[1])); });
  }

  function createArenaMap() {
    walls = new Set();
    buildings = [];
    addBoundaryWalls();
    addBuilding(2, 3, 3, 1, 'ruin', {
      x: 5, y: 4, name: '遗忘藏书楼', icon: '+', kind: 'knowledge',
      description: '拾回散落的知识，获得 2 点知识。'
    });
    addBuilding(8, 4, 2, 1, 'ruin', {
      x: 7, y: 4, name: '裂纹钟楼', icon: '!', kind: 'exposed',
      description: '钟声惊醒了敌人；下一次受击额外损失 2 点知识。'
    });
    addBuilding(12, 1, 3, 1, 'ruin', {
      x: 11, y: 1, name: '守望高台', icon: '◇', kind: 'shield',
      description: '高台护佑你：抵消下一次受击的 3 点伤害。'
    });
    addBuilding(17, 6, 3, 1, 'ruin', {
      x: 16, y: 6, name: '余烬祭坛', icon: '+', kind: 'knowledge',
      description: '余烬照亮心智，获得 2 点知识。'
    });
    addBuilding(8, 11, 3, 1, 'ruin', {
      x: 7, y: 11, name: '蚀雾庭院', icon: '!', kind: 'exposed',
      description: '蚀雾缠身；下一次受击额外损失 2 点知识。'
    });
    [
      [6, 2], [6, 3], [6, 4], [6, 5], [6, 6],
      [6, 9], [6, 10], [6, 11], [6, 12],
      [10, 1], [10, 2], [10, 3], [10, 4],
      [10, 7], [10, 8], [10, 9], [10, 10],
      [14, 4], [14, 5], [14, 6], [14, 7],
      [14, 10], [14, 11], [14, 12], [14, 13],
      [3, 8], [4, 8], [5, 8],
      [17, 6], [18, 6], [19, 6],
      [8, 12], [9, 12], [10, 12],
      [2, 3], [3, 3], [4, 3],
      [8, 5], [9, 5],
      [12, 2], [13, 2], [14, 2],
      [17, 9], [18, 9], [19, 9],
      [3, 11], [4, 11]
    ].forEach(function (point) { walls.add(key(point[0], point[1])); });
  }

  function addBoundaryWalls() {
    for (var x = 0; x < COLS; x++) {
      walls.add(key(x, 0));
      walls.add(key(x, ROWS - 1));
    }
    for (var y = 0; y < ROWS; y++) {
      walls.add(key(0, y));
      walls.add(key(COLS - 1, y));
    }
  }

  function addBuilding(x, y, width, height, style, effect, name) {
    buildings.push({
      x: x,
      y: y,
      width: width,
      height: height,
      style: style,
      effect: effect || null,
      name: name || (effect && effect.name) || ''
    });
    for (var row = y; row < y + height; row++) {
      for (var column = x; column < x + width; column++) {
        walls.add(key(column, row));
      }
    }
  }

  function key(x, y) {
    return x + ',' + y;
  }

  function blocked(x, y) {
    return x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1 || walls.has(key(x, y));
  }

  function closestNpc() {
    var nearest = null;
    var distance = Infinity;
    VILLAGE_NPCS.forEach(function (npc, index) {
      var d = Math.abs(npc.x - player.x) + Math.abs(npc.y - player.y);
      if (d < distance) {
        distance = d;
        nearest = { npc: npc, index: index, distance: d };
      }
    });
    return nearest && nearest.distance <= 2 ? nearest : null;
  }

  function interact() {
    if (mode === 'dialogue') {
      var next = overlay.querySelector('.dialog-next');
      if (next) next.click();
      return;
    }
    if (mode !== 'village') return;
    var nearby = closestNpc();
    if (!nearby) {
      announce('再靠近一位村民，按 E 开始交谈。');
      return;
    }
    var completed = BOSSES.filter(function (boss) { return save.defeated.includes(boss.id); }).length;
    var title = nearby.npc.name + ' · 村民';
    if (nearby.npc.id === 'mentor') {
      if (tutorialStage === 'talk') {
        startTutorialQuestion();
        return;
      }
      var mentorLines = save.comprehensiveDefeated
        ? ['阿砚把那盏守了许多年的灯交到你手里：「最后一层雾也散了。村民们不再害怕说出自己的故事，因为他们知道，迷路时总有人愿意听。」',
          '「去看看石碑吧。那上面刻下的，不只是你的姓氏，也是这座村庄重新开口的第一天。」']
        : completed === BOSSES.length
          ? ['阿砚望向村外，灯焰映出三道重叠的影子：「你替伊芙、奥伦和米拉找回了各自的答案。可知识之主并未认输，他们正把三种迷雾合在一起。」',
            '「这一次，不是为了某一个人的记忆，而是为了让整座村庄记住：知识能让人彼此抵达。准备好了，就去面对最后的试炼。」']
          : completed > 0
            ? ['阿砚接过你带回的消息：「已经有 ' + completed + ' 盏灯重新亮起。别忘了回去听听村民，他们的故事也会随着你的选择改变。」',
              '「剩下的知识之主各守着不同的难题。答题积攒知识，再用它谨慎地走路和挥剑。你可以从任何尚未完成的试炼开始。」']
            : nearby.npc.lines;
      showDialogue(title, mentorLines, function () {
        if (save.comprehensiveDefeated) showEnding();
        else showSelection();
      }, '引路人 · 阿砚的灯', '回到村庄', save.comprehensiveDefeated ? null : {
        label: '直接选择试炼',
        action: showSelection
      });
      return;
    }
    var lines = completed
      ? save.defeated.includes(nearby.npc.id)
        ? [nearby.npc.name + '认出了你，神情比初见时安定许多。', nearby.npc.lines[0],
          nearby.npc.recovery,
          '「下一段路仍在雾里。若你愿意，再去听听阿砚和其他村民的消息吧。」']
        : [nearby.npc.name + '望着远处尚未散去的雾：「你已经替村子找回了 ' + completed + ' 段记忆，但我的心愿还没有完成。」',
          nearby.npc.lines[0], nearby.npc.lines[1]]
      : nearby.npc.lines;
    showDialogue(title, lines, function () {
      if (save.comprehensiveDefeated) {
        showEnding();
      } else {
        showSelection();
      }
    }, completed ? '归来的英雄' : '村民的请求', '暂时离开', {
      label: '直接选择试炼',
      action: showSelection
    });
  }

  function showSelection() {
    var allBossesDefeated = save.defeated.length === BOSSES.length;
    var card = openOverlay('selection', allBossesDefeated ? '最后的试炼' : '选择挑战',
      allBossesDefeated ? '浓雾深处 · 三位知识之主卷土重来' : '雾林深处 · 未完成的试炼');
    card.appendChild(element('p', 'overlay-copy', allBossesDefeated
      ? '三位知识之主不甘落败，将在综合试炼中一同归来。村庄出生点附近已立起纪念石碑，迷雾也已完全散去。击败他们，雾村才能迎来真正的黎明。'
      : '答题获得知识点；移动和挥剑各消耗 1 点。每击败一位知识之主，视野便会穿透更远的迷雾。'));
    var choices = element('div', 'challenge-list');
    if (!allBossesDefeated) {
      BOSSES.forEach(function (boss) {
        if (save.defeated.includes(boss.id)) return;
        var choice = button('', 'challenge-choice', function () {
          showDialogue(boss.name + ' · 雾中来信', [boss.arrival,
            '阿砚的声音从村口传来：「若还没准备好，可以先回村休息；每一道正确答案，都是你在战场上多走一步的光。」'],
          function () { startBattle([boss.id]); }, boss.title + ' · 试炼前');
        });
        choice.appendChild(element('strong', '', boss.title));
        choice.appendChild(element('span', '', '挑战 ' + boss.name));
        choices.appendChild(choice);
      });
    } else {
      choices.appendChild(button(
        '综合挑战 · 三位 boss 同时来袭',
        'challenge-choice challenge-combined',
        function () {
          showDialogue('三道雾影 · 最后的约定', [
            '三位知识之主同时现身。时序之主说：「我们各自守着一段语言，却忘了语言本来就为了让人相遇。」',
            '岁月之主接过话：「若你能把三种知识放在一起，雾村的钟声便会传到每一扇门前。」',
            '归途之主望向黑湖：「这最后一程，没有人能替你走。但村民的灯，会一直等你回来。」'
          ], function () { startBattle(BOSSES.map(function (boss) { return boss.id; })); },
          '终章前 · 三位知识之主卷土重来');
        }
      ));
    }
    card.appendChild(choices);
    card.appendChild(button('回到村庄', 'quiet-button overlay-back', function () {
      setMode('village');
      draw();
    }));
    var first = choices.querySelector('button');
    if (first) first.focus();
  }

  function startBattle(bossIds) {
    scene = 'arena';
    battleBosses = bossIds.slice();
    knowledge = isEasyMode() ? 5 : 0;
    buildingBuffs = { shield: nextBattleShield, exposed: 0 };
    nextBattleShield = 0;
    usedBuildingEffects.clear();
    battleLog = [];
    swordEffects = [];
    activeQuestion = null;
    battlePauseAt = null;
    player = { x: 2, y: 7, facing: 'right' };
    createArenaMap();
    traps = [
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
    portals = [
      { x: 3, y: 12, toX: 18, toY: 2 },
      { x: 18, y: 2, toX: 3, toY: 12 }
    ];
    enemies = [];
    var spots = [{ x: 18, y: 4 }, { x: 18, y: 8 }, { x: 18, y: 11 }];
    bossIds.forEach(function (id, index) {
      var boss = getBoss(id);
      if (!boss) return;
      enemies.push({
        id: id,
        kind: 'boss',
        name: boss.name,
        title: boss.title,
        color: boss.color,
        x: spots[index].x,
        y: spots[index].y,
        hp: isEasyMode() ? 14 : 20,
        maxHp: isEasyMode() ? 14 : 20,
        attacks: 0,
        nextMove: performance.now() + 1500,
        nextAttack: performance.now() + 4200,
        attackEffect: null,
        alive: true
      });
      questionPools[id] = [];
    });
    setMode('battle');
    updateSightLabel();
    chapterTitle.textContent = bossIds.length > 1 ? '三位知识之主' : getBoss(bossIds[0]).name;
    announce('试炼开始 · ' + (isEasyMode() ? '轻松模式：初始 5 点知识，答对 +2。' : '标准模式：知识从 0 开始。') +
      ' 按 Q 答题；攻击代价与敌人生命显示在状态栏。');
    updateHud();
    draw();
    document.getElementById('answer-action').focus();
  }

  function getBoss(id) {
    return BOSSES.filter(function (boss) { return boss.id === id; })[0];
  }

  function updateHud() {
    hudName.textContent = save.surname || '—';
    knowledgeCount.textContent = String(knowledge);
    bossProgress.textContent = save.defeated.length + ' / 3';
    updateDifficultyControl();
    var comprehensiveUnlocked = save.defeated.length === BOSSES.length;
    comprehensivePracticeLink.setAttribute('aria-disabled', String(!comprehensiveUnlocked));
    comprehensivePracticeLink.tabIndex = comprehensiveUnlocked ? 0 : -1;
    comprehensivePracticeLink.textContent = comprehensiveUnlocked
      ? '综合练习'
      : '综合练习（击败三位知识之主解锁）';
    enemyStatus.hidden = mode !== 'battle' && mode !== 'question' && mode !== 'questionResult';
    leaveBattleAction.hidden = mode !== 'battle';
    if (!enemyStatus.hidden) {
      enemyStatus.textContent = enemies.filter(function (enemy) { return enemy.alive; })
        .map(function (enemy) {
          return enemy.name + ' ' + enemy.hp + '/' + enemy.maxHp;
        }).join('　·　') || '战场已肃清';
      if (buildingBuffs.shield > 0) enemyStatus.textContent += '　·　护盾 ' + buildingBuffs.shield;
      if (buildingBuffs.exposed > 0) enemyStatus.textContent += '　·　易伤 +' + buildingBuffs.exposed;
      if (nextBattleShield > 0 && mode !== 'battle') enemyStatus.textContent += '　·　守夜护盾 ' + nextBattleShield;
    }
    updateAccessibleStatus();
  }

  function movePlayer(direction) {
    var vector = DIRECTIONS[direction];
    if (!vector || (mode !== 'village' && mode !== 'battle')) return;
    player.facing = direction;
    var nx = player.x + vector.x;
    var ny = player.y + vector.y;
    if (blocked(nx, ny) || enemyAt(nx, ny) || npcAt(nx, ny)) {
      draw();
      return;
    }
    if (mode === 'battle') {
      if (knowledge < 1) {
        failBattle('知识点不足，无法继续移动。');
        return;
      }
      knowledge--;
    }
    player.x = nx;
    player.y = ny;
    var portal = portals.filter(function (item) { return item.x === nx && item.y === ny; })[0];
    if (portal && !blocked(portal.toX, portal.toY) && !enemyAt(portal.toX, portal.toY)) {
      player.x = portal.toX;
      player.y = portal.toY;
      announce('传送门将你送往迷宫的另一端。');
    }
    var trap = traps.filter(function (item) { return item.x === player.x && item.y === player.y; })[0];
    if (trap) {
      var trapDamage = isEasyMode() ? 1 : 2;
      knowledge -= trapDamage;
      announce('你踏入' + trap.label + '陷阱，损失 ' + trapDamage + ' 点知识。');
      if (knowledge < 0) {
        updateHud();
        failBattle('知识点跌破了零，迷雾吞没了你的意识。');
        return;
      }
    }
    activateBuildingEffect(player.x, player.y);
    updateHud();
    draw();
    if (scene === 'village' && tutorialStage === 'move' && player.x === 3 && player.y === 7) {
      continueTutorialAfterMove();
    }
  }

  function npcAt(x, y) {
    return scene === 'village' && VILLAGE_NPCS.some(function (npc) { return npc.x === x && npc.y === y; });
  }

  function enemyAt(x, y) {
    return scene === 'arena' && enemies.some(function (enemy) {
      return enemy.alive && enemy.x === x && enemy.y === y;
    });
  }

  function attack() {
    if (mode !== 'battle') return;
    var now = performance.now();
    if (now - lastPlayerAttack < 260) return;
    lastPlayerAttack = now;
    if (knowledge < 1) {
      failBattle('知识点不足，无法挥剑。');
      return;
    }
    knowledge--;
    swordEffects.push({
      x: player.x,
      y: player.y,
      direction: player.facing,
      team: 'player',
      started: now,
      duration: 460,
      maxRadius: TILE * 2,
      hit: new Set()
    });
    announce('挥剑斩出扩展剑弧，消耗 1 点知识。');
    updateHud();
    draw();
  }

  function openQuestion() {
    if (mode !== 'battle') return;
    var livingBosses = enemies.filter(function (enemy) { return enemy.alive && enemy.kind === 'boss'; });
    if (!livingBosses.length) {
      announce('战场已肃清。');
      return;
    }
    pauseBattleClock();
    var bossId = livingBosses[Math.floor(Math.random() * livingBosses.length)].id;
    var card = openOverlay('loadingQuestion', '准备题目', '正在加载本场试炼的题库…');
    card.appendChild(element('p', 'overlay-copy', '首次加载时会准备这类题目，请稍候。'));
    window.FogboundData.loadCategory(bossId).then(function (bank) {
      if (mode !== 'loadingQuestion') return;
      activeQuestion = getQuestion(bossId, bank);
      renderBattleQuestion();
    }).catch(function (error) {
      if (mode !== 'loadingQuestion') return;
      card = openOverlay('questionLoadError', '题库加载失败', error.message);
      card.appendChild(element('p', 'overlay-copy', '请检查本地题库文件后重试；战斗不会因此扣除知识点。'));
      card.appendChild(button('重试加载', 'primary-button dialog-next', function () {
        setMode('battle');
        openQuestion();
      }));
      card.appendChild(button('返回战场', 'quiet-button overlay-back', function () {
        resumeBattleClock();
        setMode('battle');
        draw();
      }));
      card.querySelector('.dialog-next').focus();
    });
  }

  function renderBattleQuestion() {
    var card = openOverlay('question', '答题积攒知识', '按 1–' + activeQuestion.opts.length + ' 或点击选项');
    card.appendChild(element('p', 'question-sentence', activeQuestion.sent));
    if (activeQuestion.cn) card.appendChild(element('p', 'question-hint', '（' + activeQuestion.cn + '）'));
    appendTranslationControl(card, activeQuestion);
    var options = element('div', 'question-options');
    activeQuestion.opts.forEach(function (option, index) {
      options.appendChild(button((index + 1) + '. ' + option, 'answer-choice', function () {
        answer(index);
      }));
    });
    card.appendChild(options);
    card.appendChild(button('返回战场', 'quiet-button overlay-back', resumeQuestion));
    card.appendChild(button('离开战场并复盘', 'quiet-button overlay-back', leaveBattle));
    options.querySelector('button').focus();
    updateHud();
  }

  function getQuestion(id, bank) {
    var queue = questionPools[id];
    if (!queue || !queue.length) {
      queue = window.Engine.seededShuffle(bank, Math.floor(Math.random() * 2147483647));
      questionPools[id] = queue;
    }
    return questionPools[id].shift();
  }

  function answer(index) {
    if (mode !== 'question' || !activeQuestion || !Number.isInteger(index) ||
        index < 0 || index >= activeQuestion.opts.length) return;
    var correct = index === activeQuestion.idx;
    var selected = activeQuestion.opts[index];
    if (correct) {
      knowledge += isEasyMode() ? 2 : 1;
    } else {
      knowledge--;
    }
    var question = activeQuestion;
    activeQuestion = null;
    battleLog.push({
      sent: question.sent,
      translation: question.translation || '',
      picked: selected,
      answer: question.opts[question.idx],
      why: question.why || '',
      correct: correct
    });
    var feedback = correct
      ? '知识点 +' + (isEasyMode() ? 2 : 1)
      : '知识点 -1';
    if (knowledge < 0) {
      failBattle('答错使知识点跌破了零，迷雾吞没了你的意识。');
      return;
    }
    var card = openOverlay('questionResult', correct ? '判断正确' : '再辨一辨', feedback);
    card.appendChild(element('p', 'question-sentence', question.sent));
    if (question.translation) card.appendChild(element('p', 'question-translation', question.translation));
    card.appendChild(element('p', correct ? 'result-correct' : 'result-wrong',
      '你的答案：' + selected + '　·　正确答案：' + question.opts[question.idx]));
    if (!correct && question.why) card.appendChild(element('p', 'explanation', question.why));
    card.appendChild(button('继续答题 · Enter', 'primary-button dialog-next', continueQuestion));
    card.appendChild(button('结束答题，返回战场', 'quiet-button overlay-back', resumeBattle));
    card.appendChild(button('退出战场并复盘', 'quiet-button overlay-back', leaveBattle));
    card.querySelector('.dialog-next').focus();
    updateHud();
    announce(correct
      ? '答对了，获得 ' + (isEasyMode() ? 2 : 1) + ' 点知识。'
      : '答错了，失去 1 点知识。');
  }

  function resumeBattle() {
    if (mode !== 'questionResult') return;
    resumeBattleClock();
    setMode('battle');
    draw();
  }

  function resumeQuestion() {
    if (mode !== 'question') return;
    activeQuestion = null;
    resumeBattleClock();
    setMode('battle');
    draw();
  }

  function continueQuestion() {
    if (mode !== 'questionResult') return;
    setMode('battle');
    openQuestion();
  }

  function pauseBattleClock() {
    if (battlePauseAt == null) battlePauseAt = performance.now();
  }

  function resumeBattleClock() {
    if (battlePauseAt == null) return;
    var pausedFor = performance.now() - battlePauseAt;
    enemies.forEach(function (enemy) {
      enemy.nextMove += pausedFor;
      enemy.nextAttack += pausedFor;
      if (enemy.attackEffect) enemy.attackEffect.started += pausedFor;
    });
    swordEffects.forEach(function (effect) {
      effect.started += pausedFor;
    });
    battlePauseAt = null;
  }

  function applyEnemyAttack(enemy) {
    if (mode !== 'battle') return;
    var damage;
    if (enemy.kind === 'boss') {
      enemy.attacks++;
      if (enemy.attacks % 10 === 0) {
        damage = isEasyMode() ? 10 : 20;
        spawnMinion(enemy);
        announce(enemy.name + '发动大招并召来小怪！知识点 -' + damage + '。');
      } else {
        damage = isEasyMode() ? 3 : 5;
        announce(enemy.name + '发动普通攻击。知识点 -' + damage + '。');
      }
    } else {
      damage = 1;
      announce('小怪袭来。知识点 -1。');
    }
    if (buildingBuffs.exposed > 0) {
      damage += buildingBuffs.exposed;
      buildingBuffs.exposed = 0;
    }
    if (buildingBuffs.shield > 0) {
      damage = Math.max(0, damage - buildingBuffs.shield);
      buildingBuffs.shield = 0;
    }
    knowledge -= damage;
    enemy.nextAttack = performance.now() + (enemy.kind === 'boss' ? 2300 : 1500);
    updateHud();
    if (knowledge <= 0) {
      failBattle('敌人的攻击耗尽了你的知识点。');
    }
  }

  function startEnemyAttack(enemy, now) {
    var dx = player.x - enemy.x;
    var dy = player.y - enemy.y;
    var direction = Math.abs(dx) >= Math.abs(dy)
      ? (dx >= 0 ? 'right' : 'left')
      : (dy >= 0 ? 'down' : 'up');
    enemy.attackEffect = {
      x: enemy.x,
      y: enemy.y,
      direction: direction,
      team: 'enemy',
      started: now,
      duration: 620,
      maxRadius: TILE * 2
    };
    enemy.nextAttack = now + (enemy.kind === 'boss' ? 2700 : 1900);
    announce(enemy.name + '蓄力挥出扩展剑弧！');
  }

  function spawnMinion(boss) {
    var candidates = [
      { x: boss.x + 1, y: boss.y },
      { x: boss.x - 1, y: boss.y },
      { x: boss.x, y: boss.y + 1 },
      { x: boss.x, y: boss.y - 1 }
    ];
    var spawn = candidates.filter(function (point) {
      return !blocked(point.x, point.y) && !enemyAt(point.x, point.y) &&
        (point.x !== player.x || point.y !== player.y);
    })[0];
    if (!spawn) return;
    enemies.push({
      id: 'minion-' + Math.random().toString(36).slice(2),
      kind: 'minion',
      name: '雾中小怪',
      color: '#9c6d51',
      x: spawn.x,
      y: spawn.y,
      hp: 10,
      maxHp: 10,
      nextMove: performance.now() + 1000,
      nextAttack: performance.now() + 1600,
      attackEffect: null,
      alive: true
    });
  }

  function failBattle(message) {
    if (mode !== 'battle' && mode !== 'question' && mode !== 'questionResult') return;
    activeQuestion = null;
    battlePauseAt = null;
    knowledge = 0;
    updateHud();
    announce(message);
    var retryIds = battleBosses.slice();
    var card = openOverlay('defeat', '雾再次吞没了道路', '挑战失败');
    card.appendChild(element('p', 'overlay-copy', message + ' 本局知识点已清空，可以重新挑战或回到村庄。'));
    var defeatedBoss = getBoss(battleBosses[0]);
    if (defeatedBoss) {
      card.appendChild(element('p', 'dialogue-line',
        '雾中传来' + defeatedBoss.name + '的低语：「路还没有走完。先听清题目的线索，再决定下一步。」'));
    }
    card.appendChild(button('重新挑战', 'primary-button', function () { startBattle(retryIds); }));
    card.appendChild(button('回到村庄并复盘', 'quiet-button overlay-back', function () {
      showBattleReview('失败 · 本局解析', village);
    }));
    card.querySelector('button').focus();
    updateHud();
  }

  function finishBattle() {
    battleBosses.forEach(function (id) {
      if (!save.defeated.includes(id)) save.defeated.push(id);
    });
    if (battleBosses.length === BOSSES.length) save.comprehensiveDefeated = true;
    saveProgress();
    updateSightLabel();
    showBattleReview('胜利 · 试炼复盘', afterBattle);
  }

  function afterBattle() {
    if (save.comprehensiveDefeated) {
      showEnding();
      return;
    }
    showPostBossScene();
  }

  function showPostBossScene(bossId) {
    var defeatedBoss = getBoss(bossId || battleBosses[0]);
    if (!defeatedBoss) return;
    village();
    runner = { x: COLS - 2, y: 7, nextStep: performance.now() + 350 };
    var lines = [
      '村民们从屋檐下走出来，望着退散的雾，彼此传递着消息。「英语王真的打败了知识之主！你看，街角的灯又亮起来了。」',
      defeatedBoss.aftermath,
      '阿砚把三盏灯并排放在门前：「你带回来的不只是胜利，还有能说清时间、起点与归途的语言。每驱散一层雾，我们就能多看见一条回家的路。」'
    ];
    if (save.defeated.length === BOSSES.length) {
      lines.push('一位年轻村民穿过薄雾跑来，低声道：「三位知识之主仍不死心，正于雾底重聚。他们要一同卷土重来——请为最后的综合试炼做好准备。」');
      lines.push('阿砚指向村口出生点旁新立的石碑：「这是村民为你立下的纪念。去看看吧；等你准备好，再迎接最后的试炼。」');
    } else {
      lines.push('一位年轻村民穿过薄雾跑来，停在你面前：「远处还有雾没有散去。还有别的知识之主，请再帮我们一次吧。」');
    }
    showDialogue('雾中的传颂', lines, function () {
      showSelection();
    }, '归村 · 人们传颂着你的事迹');
  }

  function jumpToBossAftermath(bossId) {
    var boss = getBoss(bossId);
    if (!boss) return;
    stopHeldMovement();
    if (!save.defeated.includes(bossId)) save.defeated.push(bossId);
    save.bossDefeats = Math.max(save.bossDefeats, save.defeated.length);
    saveProgress();
    showPostBossScene(bossId);
  }

  function jumpToEnding() {
    stopHeldMovement();
    save.defeated = BOSSES.map(function (boss) { return boss.id; });
    save.bossDefeats = BOSSES.length;
    save.comprehensiveDefeated = true;
    saveProgress();
    showEnding();
  }

  function showBattleReview(title, onComplete) {
    var card = openOverlay('battleReview', title, '本局答题解析 · 共 ' + battleLog.length + ' 题');
    if (!battleLog.length) {
      card.appendChild(element('p', 'overlay-copy', '本局没有完成答题。'));
    }
    battleLog.forEach(function (entry, index) {
      var item = element('section', 'battle-review-item');
      item.appendChild(element('h3', 'battle-review-question', (index + 1) + '. ' + entry.sent));
      if (entry.translation) item.appendChild(element('p', 'question-translation', entry.translation));
      item.appendChild(element(
        'p',
        entry.correct ? 'result-correct' : 'result-wrong',
        '你的答案：' + entry.picked + '　·　正确答案：' + entry.answer
      ));
      if (entry.why) item.appendChild(element('p', 'explanation', entry.why));
      card.appendChild(item);
    });
    card.appendChild(button('继续', 'primary-button dialog-next', onComplete));
    card.querySelector('.dialog-next').focus();
  }

  function leaveBattle() {
    if (mode !== 'battle' && mode !== 'question' && mode !== 'questionResult') return;
    activeQuestion = null;
    battlePauseAt = null;
    showBattleReview('离开战场 · 本局解析', function () {
      village();
      announce('你离开了战场。未击败的知识之主仍在迷宫中。');
    });
  }

  function showEnding() {
    scene = 'village';
    createVillageMap();
    player = { x: 10, y: 7, facing: 'up' };
    enemies = [];
    knowledge = 0;
    setMode('epilogue');
    var card = openOverlay('epilogue', '石碑上的姓氏', '终章 · 雾散之后');
    var stone = element('div', 'stone-inscription', save.surname || '无名');
    card.appendChild(stone);
    var lines = [
      { speaker: '伊芙', text: '「我把那张写满擦痕的纸留在石碑旁。已经完成的事、刚刚发生的事、还没有到来的事——现在我终于知道，记忆可以继续向前。」' },
      { speaker: '奥伦', text: '「钟楼走过了漫长的岁月，也终于等到了重新开始的时刻。for 记下这段时间，since 记下我们从何时不再害怕。」' },
      { speaker: '米拉', text: '「湖边的船回来了。我哥哥也回来了。原来一段旅程结束后，仍然可以带着新的故事重新出发。」' },
      { speaker: '阿砚', text: '「石碑上的姓氏属于你，也属于所有曾在雾中彼此等待的人。村庄会记得：愿意倾听、愿意学习的人，总能为别人点亮一盏灯。」' }
    ];
    var lineIndex = 0;
    var dialoguePanel = createDialoguePanel(lines[0].speaker, lines[0].text);
    var nextLine = button('继续', 'primary-button dialog-next', advanceEpilogue);
    dialoguePanel.setAttribute('aria-live', 'polite');
    card.appendChild(dialoguePanel);
    card.appendChild(nextLine);
    nextLine.focus();
    draw();

    function advanceEpilogue() {
      if (lineIndex + 1 < lines.length) {
        lineIndex++;
        nextLine.disabled = true;
        transitionDialoguePanel(dialoguePanel, lines[lineIndex].speaker, lines[lineIndex].text, function () {
          nextLine.disabled = false;
          nextLine.focus();
        });
        return;
      }
      nextLine.remove();
      card.appendChild(element('p', 'ending-tagline', '下一步，敬请期待'));
      var actions = element('div', 'epilogue-actions');
      actions.appendChild(button('回村看看', 'primary-button', returnToVillage));
      var restart = button('重新开始故事', 'quiet-button overlay-back', resetAdventure);
      actions.appendChild(restart);
      card.appendChild(actions);
      actions.firstChild.focus();
      announce('大结局：' + save.surname + ' 姓氏被刻在石碑上。');
    }

    function returnToVillage() {
      scene = 'village';
      createVillageMap();
      player = { x: 2, y: 7, facing: 'right' };
      enemies = [];
      battleBosses = [];
      runner = null;
      chapterTitle.textContent = '雾村 · 黎明之后';
      updateSightLabel();
      setMode('village');
      draw();
      announce('你回到了雾村。村民们在新立的石碑旁迎接你。');
    }
  }

  function resetAdventure() {
    if (!window.confirm('重新开始会清除已击败的 boss 记录，确定继续吗？')) return;
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (error) {
      console.error('无法清除冒险存档：', error);
      saveNote.textContent = '清档失败：浏览器存储不可用';
      announce('无法清除存档，请检查浏览器存储权限。');
      return;
    }
    save = { surname: '', defeated: [], bossDefeats: 0, comprehensiveDefeated: false, difficulty: 'standard' };
    knowledge = 0;
    enemies = [];
    battleBosses = [];
    intro.hidden = false;
    adventure.hidden = true;
    overlay.hidden = true;
    overlay.textContent = '';
    mode = 'intro';
    surnameInput.value = '';
    surnameInput.focus();
    document.body.dataset.mode = 'intro';
  }

  function showHelp() {
    if (helpPanel) return;
    helpReturnFocus = document.activeElement;
    helpPanel = element('div', 'help-overlay');
    helpPanel.setAttribute('role', 'dialog');
    helpPanel.setAttribute('aria-modal', 'true');
    helpPanel.setAttribute('aria-labelledby', 'help-title');
    var card = element('section', 'help-card');
    var heading = element('h2', 'overlay-title', '雾村冒险说明');
    heading.id = 'help-title';
    card.appendChild(heading);
    var markdown = [
      '# 操作',
      '- 方向键或 WASD：移动；战场中每格消耗 1 点知识。',
      '- Q：原地答题；标准模式答对 +1、答错 -1。答题可无限继续，直到选择返回。',
      '- Space：挥剑，消耗 1 点知识；剑弧逐渐扩展，最多覆盖前方两格。',
      '- E：靠近村民交谈。数字键 1–4：选择答案。',
      '- F1 或 ?：随时打开本说明；Esc：关闭说明。',
      '- 剧情跳转：Ctrl+Shift+F2/F3/F4 分别跳到对应知识之主战败后的剧情；Ctrl+Shift+F5 直接进入全员通关结局。开始冒险后可用。',
      '',
      '# 战斗规则',
      '- 标准模式 boss：每次命中减少 1 HP，命中 20 次击败。轻松模式 boss 生命为 14。',
      '- boss 朝前挥出两格范围的红色剑弧；剑弧完成时命中才会造成伤害。',
      '- 标准模式 boss 每十次攻击发动大招，扣 20 点并召唤小怪；普通攻击扣 5 点。轻松模式每场以 5 点知识开始，答对 +2，普通/大招伤害为 3/10。',
      '- 小怪每次攻击扣 1 点；受到 10 次剑击后消失。',
      '- 知识点不足以移动或挥剑时挑战失败；任何行为使知识点跌到 0 以下，也会立即失败。',
      '- 答错扣 1 点；若知识点原本为 0，答错会跌为负数并立即失败。',
      '- 战斗胜利或离开战场时，会显示本局所有已答题目的答案与解析。',
      '',
      '# 地图与进度',
      '- 村庄守夜祠可为下一场战斗储存 3 点护盾；遗迹旁带符号的地砖各有一次效果：+ 回复 2 点知识，◇ 抵消下一次受击的 3 点伤害，! 使下一次受击多损失 2 点知识。',
      '- 蓝色传送门可穿越战场；红色陷阱在标准/轻松模式分别损失 2/1 点知识。建筑与遗迹会阻挡通行。',
      '- 在村庄状态菜单可切换难度；切换仅影响之后开始的战斗，标准模式保留原有规则。',
      '- 初始视野为 4 格；每击败一位单体 boss，视野扩大 0.75 格。三位单体 boss 全部击败后，终局之战前迷雾完全散去。',
      '- 先分别击败三位 boss，才会解锁三位 boss 同时归来的综合挑战。',
      '- boss 会寻路、避开陷阱，并尝试躲避玩家的剑弧。',
      '- 通关进度和姓氏保存在本机浏览器；“重新开始”会清除记录。'
    ].join('\n');
    renderMarkdown(card, markdown);
    var close = button('关闭 · Esc', 'primary-button help-close', closeHelp);
    card.appendChild(close);
    helpPanel.appendChild(card);
    helpPanel.addEventListener('click', function (event) {
      if (event.target === helpPanel) closeHelp();
    });
    document.body.appendChild(helpPanel);
    close.focus();
  }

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

  function closeHelp() {
    if (!helpPanel) return;
    helpPanel.remove();
    helpPanel = null;
    if (helpReturnFocus && typeof helpReturnFocus.focus === 'function') helpReturnFocus.focus();
    else if (mode === 'battle' || mode === 'village') canvas.focus();
  }

  function findNextStep(enemy) {
    var queue = [{ x: enemy.x, y: enemy.y, first: null }];
    var visited = new Set([key(enemy.x, enemy.y)]);
    var goal = key(player.x, player.y);
    while (queue.length) {
      var current = queue.shift();
      if (key(current.x, current.y) === goal) return current.first;
      Object.keys(DIRECTIONS).forEach(function (direction) {
        var vector = DIRECTIONS[direction];
        var nx = current.x + vector.x;
        var ny = current.y + vector.y;
        var nextKey = key(nx, ny);
        if (visited.has(nextKey) || blocked(nx, ny) || isTrap(nx, ny) ||
            (enemyAt(nx, ny) && (nx !== enemy.x || ny !== enemy.y))) return;
        visited.add(nextKey);
        queue.push({
          x: nx,
          y: ny,
          first: current.first || { x: nx, y: ny }
        });
      });
    }
    return null;
  }

  function isTrap(x, y) {
    return traps.some(function (trap) { return trap.x === x && trap.y === y; });
  }

  function moveEnemy(enemy, now) {
    if (now < enemy.nextMove || !enemy.alive || enemy.attackEffect) return;
    enemy.nextMove = now + (enemy.kind === 'boss' ? 320 : 260);
    var distance = Math.abs(enemy.x - player.x) + Math.abs(enemy.y - player.y);
    var threateningSwing = swordEffects.some(function (effect) {
      return effect.team === 'player' && now < effect.started + effect.duration &&
        withinAttackArc(effect, enemy.x, enemy.y, TILE * 2);
    });
    if (threateningSwing) {
      var dodge = Object.keys(DIRECTIONS).map(function (direction) {
        var vector = DIRECTIONS[direction];
        return { x: enemy.x + vector.x, y: enemy.y + vector.y };
      }).filter(function (point) {
        return !blocked(point.x, point.y) && !isTrap(point.x, point.y) &&
          !enemyAt(point.x, point.y) &&
          Math.abs(point.x - player.x) + Math.abs(point.y - player.y) > distance;
      })[0];
      if (dodge) {
        enemy.x = dodge.x;
        enemy.y = dodge.y;
        return;
      }
    }
    if (distance <= 2) return;
    var target = findNextStep(enemy);
    if (!target) return;
    if (!enemyAt(target.x, target.y) && (target.x !== player.x || target.y !== player.y)) {
      enemy.x = target.x;
      enemy.y = target.y;
    }
  }

  function updateBattle(now) {
    if (mode !== 'battle') return;
    updateSwordEffects(now);
    enemies.forEach(function (enemy) { moveEnemy(enemy, now); });
    if (mode !== 'battle') return;
    enemies.slice().forEach(function (enemy) {
      if (!enemy.alive || mode !== 'battle') return;
      if (enemy.attackEffect) {
        if (now - enemy.attackEffect.started >= enemy.attackEffect.duration) {
          var hit = withinAttackArc(enemy.attackEffect, player.x, player.y, TILE * 2);
          enemy.attackEffect = null;
          if (hit) applyEnemyAttack(enemy);
        }
        return;
      }
      var dx = (player.x - enemy.x) * TILE;
      var dy = (player.y - enemy.y) * TILE;
      if (Math.sqrt(dx * dx + dy * dy) <= TILE * 2.15 && now >= enemy.nextAttack) {
        startEnemyAttack(enemy, now);
      }
    });
    updateHud();
  }

  function withinAttackArc(effect, targetX, targetY, maxRadius) {
    var dx = (targetX - effect.x) * TILE;
    var dy = (targetY - effect.y) * TILE;
    var radius = Math.sqrt(dx * dx + dy * dy);
    if (radius < TILE * 0.35 || radius > maxRadius) return false;
    var direction = DIRECTIONS[effect.direction];
    var forward = dx * direction.x + dy * direction.y;
    var side = Math.abs(dx * direction.y - dy * direction.x);
    return forward > 0 && side <= forward * 1.15 + TILE * 0.25;
  }

  function updateSwordEffects(now) {
    swordEffects.forEach(function (effect) {
      var progress = Math.min(1, (now - effect.started) / effect.duration);
      var radius = effect.maxRadius * progress;
      enemies.forEach(function (enemy) {
        if (!enemy.alive || effect.hit.has(enemy.id)) return;
        if (withinAttackArc(effect, enemy.x, enemy.y, radius)) {
          effect.hit.add(enemy.id);
          damageEnemy(enemy);
        }
      });
    });
    swordEffects = swordEffects.filter(function (effect) {
      return now - effect.started < effect.duration;
    });
  }

  function damageEnemy(target) {
    if (mode !== 'battle' || !target.alive) return;
    target.hp--;
    announce('剑弧命中 ' + target.name + '。还需 ' + target.hp + ' 次命中。');
    if (target.hp <= 0) {
      target.alive = false;
      if (target.kind === 'boss') {
        save.bossDefeats++;
        saveProgress();
        updateSightLabel();
        announce(target.name + '倒下了，视野穿透迷雾更远了。');
      }
      else announce('小怪被击退，消失在雾中。');
      if (!enemies.some(function (enemy) { return enemy.alive && enemy.kind === 'boss'; })) {
        enemies.forEach(function (enemy) { enemy.alive = false; });
        finishBattle();
      }
    }
    updateHud();
  }

  function updateRunner(now) {
    if (!runner || now < runner.nextStep) return;
    runner.nextStep = now + 280;
    if (runner.x > player.x + 1) runner.x--;
  }

  function resizeCanvas() {
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    tileScale = Math.min(viewportWidth, viewportHeight) * 0.085 / TILE;
    canvas.width = Math.round(viewportWidth * pixelRatio);
    canvas.height = Math.round(viewportHeight * pixelRatio);
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, viewportWidth, viewportHeight);
    ctx.fillStyle = '#0a0f14';
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
    ctx.save();
    ctx.translate(viewportWidth / 2, viewportHeight / 2);
    ctx.scale(tileScale, tileScale);
    ctx.translate(-(player.x + 0.5) * TILE, -(player.y + 0.5) * TILE);
    drawFloor();
    drawWalls();
    drawBuildings();
    if (scene === 'arena') {
      traps.forEach(drawTrap);
      portals.forEach(drawPortal);
      enemies.forEach(function (enemy) {
        if (enemy.attackEffect) drawSwordEffect(enemy.attackEffect, performance.now());
      });
      swordEffects.forEach(function (effect) { drawSwordEffect(effect, performance.now()); });
      enemies.forEach(drawEnemy);
    } else {
      if (hasClearedFog()) drawMemorialStone();
      VILLAGE_NPCS.forEach(drawNpc);
      if (runner) drawRunner();
    }
    drawBuildingEffects();
    drawPlayer();
    var nearby = mode === 'village' ? closestNpc() : null;
    if (nearby) {
      ctx.fillStyle = 'rgba(207, 220, 226, .9)';
      ctx.font = (12 / tileScale) + 'px "KaiTi", "楷体", "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('E · 交谈', (player.x + 0.5) * TILE, (player.y - 0.55) * TILE);
    }
    ctx.restore();
    drawFog();
  }

  function drawMemorialStone() {
    var x = 2 * TILE;
    var y = 5 * TILE;
    var face = ctx.createLinearGradient(x + 7, y + 4, x + 36, y + 33);
    face.addColorStop(0, '#9ba1a0');
    face.addColorStop(.28, '#69747a');
    face.addColorStop(.72, '#465158');
    face.addColorStop(1, '#303a40');
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, .48)';
    ctx.beginPath();
    ctx.ellipse(x + TILE / 2, y + TILE - 2, 19, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#343d42';
    ctx.fillRect(x + 3, y + 31, 34, 5);
    ctx.fillStyle = '#879194';
    ctx.fillRect(x + 5, y + 31, 30, 2);
    ctx.fillStyle = '#4c565b';
    ctx.fillRect(x + 7, y + 36, 26, 3);

    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 31);
    ctx.lineTo(x + 9, y + 10);
    ctx.lineTo(x + 15, y + 4);
    ctx.lineTo(x + 31, y + 4);
    ctx.lineTo(x + 36, y + 10);
    ctx.lineTo(x + 34, y + 31);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(220, 225, 217, .58)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(226, 225, 208, .32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 11);
    ctx.lineTo(x + 16, y + 7);
    ctx.lineTo(x + 30, y + 7);
    ctx.lineTo(x + 33, y + 11);
    ctx.lineTo(x + 32, y + 28);
    ctx.lineTo(x + 11, y + 28);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#d4cda9';
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 10);
    ctx.lineTo(x + 24, y + 12);
    ctx.lineTo(x + 22, y + 14);
    ctx.lineTo(x + 20, y + 12);
    ctx.closePath();
    ctx.fill();

    if (save.comprehensiveDefeated) {
      ctx.fillStyle = '#e6dfc3';
      ctx.font = 'bold 10px "KaiTi", "楷体", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(20, 24, 23, .9)';
      ctx.shadowBlur = 2;
      ctx.fillText((save.surname || '雾村').slice(0, 2), x + TILE / 2, y + 21);
      ctx.shadowBlur = 0;
    }
    ctx.strokeStyle = 'rgba(226, 225, 208, .55)';
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 27);
    ctx.lineTo(x + 26, y + 27);
    ctx.stroke();
    ctx.restore();
  }

  function drawFog() {
    if (hasClearedFog()) return;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    var centerX = viewportWidth / 2;
    var centerY = viewportHeight / 2;
    var radius = TILE * (BASE_FOG_RADIUS + save.bossDefeats * FOG_RADIUS_PER_BOSS) * tileScale;
    var fog = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    fog.addColorStop(0, 'rgba(3, 6, 10, .08)');
    fog.addColorStop(.7, 'rgba(3, 6, 10, .18)');
    fog.addColorStop(.92, 'rgba(3, 6, 10, .9)');
    fog.addColorStop(1, 'rgba(3, 6, 10, 1)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);
  }

  function drawFloor() {
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var shade = ((x * 17 + y * 31) % 4) * 2;
        ctx.fillStyle = scene === 'arena'
          ? 'rgb(' + (19 + shade) + ',' + (27 + shade) + ',' + (33 + shade) + ')'
          : 'rgb(' + (24 + shade) + ',' + (34 + shade) + ',' + (40 + shade) + ')';
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.strokeStyle = 'rgba(151, 174, 184, .045)';
        ctx.strokeRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
        if ((x * 7 + y * 11) % 19 === 0) {
          ctx.fillStyle = 'rgba(196, 209, 211, .08)';
          ctx.fillRect(x * TILE + 8, y * TILE + 27, 2, 2);
        }
      }
    }
  }

  function drawWalls() {
    walls.forEach(function (position) {
      var parts = position.split(',');
      var x = Number(parts[0]) * TILE;
      var y = Number(parts[1]) * TILE;
      ctx.fillStyle = scene === 'arena' ? '#11171d' : '#182127';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = 'rgba(167, 184, 192, .08)';
      ctx.fillRect(x + 3, y + 3, TILE - 6, 3);
      ctx.strokeStyle = 'rgba(0, 0, 0, .45)';
      ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
    });
  }

  function drawBuildings() {
    buildings.forEach(function (building) {
      var x = building.x * TILE;
      var y = building.y * TILE;
      var width = building.width * TILE;
      var height = building.height * TILE;
      var ruined = building.style === 'ruin';
      var wallColor = ruined ? '#1a1b20' : '#263039';
      var roofColor = ruined ? '#30282d' : '#34444b';
      var edgeColor = ruined ? '#80605b' : '#8b9b9d';
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, .48)';
      ctx.fillRect(x - 3, y + height - 4, width + 7, 8);
      ctx.fillStyle = wallColor;
      ctx.fillRect(x + 4, y + 12, width - 8, height - 12);
      ctx.fillStyle = roofColor;
      ctx.beginPath();
      ctx.moveTo(x, y + 15);
      ctx.lineTo(x + width * .18, y);
      ctx.lineTo(x + width * .78, y + 2);
      ctx.lineTo(x + width, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, .58)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = ruined ? '#101217' : '#11191e';
      ctx.fillRect(x + width * .42, y + height * .48, width * .18, height * .52 - 5);
      ctx.fillStyle = edgeColor;
      ctx.globalAlpha = .45;
      ctx.fillRect(x + 9, y + 21, Math.max(4, width * .15), 3);
      ctx.fillRect(x + width - 14, y + 21, 5, Math.max(5, height * .22));
      ctx.globalAlpha = 1;
      if (ruined) {
        ctx.strokeStyle = 'rgba(177, 108, 99, .35)';
        ctx.beginPath();
        ctx.moveTo(x + width * .67, y + 8);
        ctx.lineTo(x + width * .58, y + 20);
        ctx.lineTo(x + width * .72, y + 29);
        ctx.stroke();
      }
      if (building.style === 'clocktower') {
        ctx.fillStyle = '#39474d';
        ctx.fillRect(x + width * .34, y - 18, width * .32, 34);
        ctx.fillStyle = '#59686d';
        ctx.beginPath();
        ctx.moveTo(x + width * .25, y - 16);
        ctx.lineTo(x + width * .5, y - 29);
        ctx.lineTo(x + width * .75, y - 16);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#9baba8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x + width * .5, y - 4, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + width * .5, y - 4);
        ctx.lineTo(x + width * .5, y - 9);
        ctx.moveTo(x + width * .5, y - 4);
        ctx.lineTo(x + width * .5 + 4, y - 2);
        ctx.stroke();
      } else if (building.style === 'temple') {
        ctx.fillStyle = '#704e47';
        ctx.beginPath();
        ctx.moveTo(x - 3, y + 13);
        ctx.lineTo(x + width * .5, y - 3);
        ctx.lineTo(x + width + 3, y + 13);
        ctx.lineTo(x + width - 2, y + 11);
        ctx.lineTo(x + width * .5, y + 3);
        ctx.lineTo(x + 2, y + 11);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#8b6a58';
        ctx.fillRect(x + 9, y + 16, 5, height * .32);
        ctx.fillRect(x + width - 14, y + 16, 5, height * .32);
      } else if (building.style === 'market') {
        ctx.fillStyle = '#8a6450';
        ctx.fillRect(x + 7, y + 21, width - 14, 11);
        ctx.fillStyle = '#b78362';
        for (var awning = 0; awning < 4; awning++) {
          ctx.fillRect(x + 8 + awning * ((width - 16) / 4), y + 21, (width - 16) / 8, 11);
        }
      } else if (building.style === 'school') {
        ctx.fillStyle = '#a5b4ac';
        ctx.fillRect(x + 12, y + 22, 10, 11);
        ctx.fillRect(x + width - 22, y + 22, 10, 11);
        ctx.strokeStyle = '#47565a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 17, y + 22);
        ctx.lineTo(x + 17, y + 33);
        ctx.moveTo(x + width - 22, y + 27);
        ctx.lineTo(x + width - 12, y + 27);
        ctx.stroke();
      } else if (building.style === 'hall') {
        ctx.fillStyle = '#9a7957';
        ctx.fillRect(x + width * .32, y + 22, width * .36, 12);
        ctx.strokeStyle = 'rgba(226, 205, 163, .65)';
        ctx.strokeRect(x + width * .32, y + 22, width * .36, 12);
      }
      if (building.name) {
        ctx.fillStyle = '#e0d3ae';
        ctx.font = 'bold 9px "KaiTi", "楷体", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, .8)';
        ctx.shadowBlur = 2;
        ctx.fillText(building.name, x + width / 2, y + height - 7);
      }
      ctx.restore();
    });
  }

  function drawTrap(trap) {
    var cx = (trap.x + 0.5) * TILE;
    var cy = (trap.y + 0.5) * TILE;
    ctx.fillStyle = 'rgba(130, 48, 57, .42)';
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(198, 111, 112, .68)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 5);
    ctx.lineTo(cx + 7, cy + 6);
    ctx.moveTo(cx + 7, cy - 7);
    ctx.lineTo(cx - 6, cy + 8);
    ctx.stroke();
  }

  function drawPortal(portal) {
    var cx = (portal.x + 0.5) * TILE;
    var cy = (portal.y + 0.5) * TILE;
    ctx.strokeStyle = 'rgba(116, 182, 198, .78)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 11, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(64, 120, 139, .2)';
    ctx.fill();
  }

  function drawNpc(npc) {
    var cx = (npc.x + 0.5) * TILE;
    var cy = (npc.y + 0.5) * TILE;
    ctx.fillStyle = 'rgba(0, 0, 0, .34)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 9, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = npc.color;
    ctx.beginPath();
    ctx.arc(cx, cy - 3, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#28333a';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 12);
    ctx.lineTo(cx - 7, cy + 1);
    ctx.lineTo(cx + 7, cy + 1);
    ctx.lineTo(cx + 12, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d7e0e1';
    ctx.font = (11 / tileScale) + 'px "KaiTi", "楷体", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(npc.name, cx, cy + 27);
  }

  function drawRunner() {
    drawNpc({
      x: runner.x,
      y: runner.y,
      name: '赶来的村民',
      color: '#c18e68'
    });
  }

  function drawEnemy(enemy) {
    if (!enemy.alive) return;
    var cx = (enemy.x + 0.5) * TILE;
    var cy = (enemy.y + 0.5) * TILE;
    ctx.fillStyle = 'rgba(0, 0, 0, .45)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    if (enemy.kind === 'boss') {
      ctx.moveTo(cx, cy - 16);
      ctx.lineTo(cx + 15, cy - 3);
      ctx.lineTo(cx + 11, cy + 14);
      ctx.lineTo(cx, cy + 18);
      ctx.lineTo(cx - 11, cy + 14);
      ctx.lineTo(cx - 15, cy - 3);
      ctx.closePath();
    } else {
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.fillStyle = '#f2d6c6';
    ctx.fillRect(cx - 5, cy - 4, 3, 3);
    ctx.fillRect(cx + 3, cy - 4, 3, 3);
    ctx.fillStyle = 'rgba(0, 0, 0, .58)';
    ctx.fillRect(cx - 15, cy - 23, 30, 4);
    ctx.fillStyle = enemy.kind === 'boss' ? '#b54e58' : '#bd885c';
    ctx.fillRect(cx - 15, cy - 23, 30 * (enemy.hp / enemy.maxHp), 4);
    if (enemy.kind === 'boss') {
      ctx.fillStyle = 'rgba(233, 226, 218, .85)';
      ctx.font = (10 / tileScale) + 'px "KaiTi", "楷体", "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(enemy.name, cx, cy - 27);
    }
  }

  function drawSwordEffect(effect, now) {
    var progress = Math.max(0, Math.min(1, (now - effect.started) / effect.duration));
    var radius = Math.max(3, effect.maxRadius * progress);
    var centerX = (effect.x + 0.5) * TILE;
    var centerY = (effect.y + 0.5) * TILE;
    var direction = DIRECTIONS[effect.direction];
    var angle = Math.atan2(direction.y, direction.x);
    var halfArc = Math.PI / 3;
    ctx.save();
    ctx.globalAlpha = (1 - progress * 0.65) * 0.82;
    ctx.fillStyle = effect.team === 'player' ? '#d9f3f5' : '#cf6466';
    ctx.strokeStyle = effect.team === 'player' ? '#efffff' : '#ef8580';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, radius, angle - halfArc, angle + halfArc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    var cx = (player.x + 0.5) * TILE;
    var cy = (player.y + 0.5) * TILE;
    ctx.fillStyle = 'rgba(0, 0, 0, .42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8dfe0';
    ctx.beginPath();
    ctx.arc(cx, cy - 6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#54717b';
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 13);
    ctx.lineTo(cx - 8, cy - 1);
    ctx.lineTo(cx + 8, cy - 1);
    ctx.lineTo(cx + 10, cy + 13);
    ctx.closePath();
    ctx.fill();
    var vector = DIRECTIONS[player.facing];
    ctx.strokeStyle = '#d9e3e3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + vector.x * 8, cy + vector.y * 5);
    ctx.lineTo(cx + vector.x * 18, cy + vector.y * 13);
    ctx.stroke();
  }

  function tick(timestamp) {
    var delta = timestamp - lastFrame;
    lastFrame = timestamp;
    frameTime += delta;
    updateRunner(timestamp);
    if (frameTime > 100) {
      frameTime = 0;
      updateBattle(timestamp);
      draw();
    }
    window.requestAnimationFrame(tick);
  }

  function stopHeldMovement() {
    heldMovement = null;
    if (movementRepeatTimer !== null) {
      window.clearInterval(movementRepeatTimer);
      movementRepeatTimer = null;
    }
  }

  function startHeldMovement(key, direction) {
    if (heldMovement === key) return;
    stopHeldMovement();
    heldMovement = key;
    movePlayer(direction);
    movementRepeatTimer = window.setInterval(function () {
      if (heldMovement !== key || (mode !== 'village' && mode !== 'battle')) {
        stopHeldMovement();
        return;
      }
      movePlayer(direction);
    }, 120);
  }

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
      if (helpPanel) closeHelp();
      else showHelp();
      return;
    }
    if (helpPanel) {
      if (keyName === 'escape') {
        event.preventDefault();
        closeHelp();
      } else keepFocusInside(event, helpPanel);
      return;
    }
    if (!isTextInput && !(target && target.closest &&
        target.closest('[contenteditable="true"]')) &&
        event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey &&
        /^F[2345]$/.test(codeName)) {
      event.preventDefault();
      event.stopPropagation();
      if (!save.surname) {
        announce('请先开始冒险，再使用剧情跳转快捷键。');
        return;
      }
      if (codeName === 'F2') jumpToBossAftermath('c1');
      else if (codeName === 'F3') jumpToBossAftermath('c2');
      else if (codeName === 'F4') jumpToBossAftermath('c3');
      else jumpToEnding();
      return;
    }
    if (!overlay.hidden) keepFocusInside(event, overlay);
    if (isTextInput) return;
    if (!isInteractiveTarget && (codeName.indexOf('Arrow') === 0 || keyName === ' ')) {
      event.preventDefault();
    }
    if (mode === 'dialogue') {
      if (keyName === 'e' && !isInteractiveTarget) interact();
      return;
    }
    if (mode === 'epilogue') {
      if (keyName === 'e' && !isInteractiveTarget) {
        var endingNext = overlay.querySelector('.dialog-next');
        if (endingNext) endingNext.click();
      }
      return;
    }
    if (mode === 'question') {
      if (/^[1-4]$/.test(keyName)) answer(Number(keyName) - 1);
      return;
    }
    if (mode === 'tutorialQuestion') {
      if (/^[1-4]$/.test(keyName)) finishTutorialQuestion(Number(keyName) - 1);
      return;
    }
    if (mode === 'tutorialResult') {
      if (keyName === 'e' && !isInteractiveTarget) finishTutorial();
      return;
    }
    if (mode === 'questionResult') {
      if (keyName === 'e' && !isInteractiveTarget) {
        var continueButton = overlay.querySelector('.dialog-next');
        if (continueButton) continueButton.click();
      }
      return;
    }
    if (mode === 'battleReview') {
      if (keyName === 'e' && !isInteractiveTarget) {
        var reviewContinue = overlay.querySelector('.dialog-next');
        if (reviewContinue) reviewContinue.click();
      }
      return;
    }
    if (mode === 'defeat') {
      if (keyName === 'r') {
        var retry = battleBosses.slice();
        startBattle(retry);
      } else if (keyName === 'v') {
        village();
      }
      return;
    }
    if (isInteractiveTarget) return;
    if (mode === 'village' && keyName === 'e') {
      interact();
      return;
    }
    if (mode !== 'village' && mode !== 'battle') return;
    var movement = {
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
    }[codeName];
    if (movement) {
      event.preventDefault();
      startHeldMovement(codeName || keyName, movement);
      return;
    }
    if (event.repeat) return;
    if (keyName === 'q' && mode === 'battle') openQuestion();
    else if (keyName === ' ' && mode === 'battle') attack();
  }

  nameForm.addEventListener('submit', function (event) {
    event.preventDefault();
    var surname = surnameInput.value.trim();
    if (!surname) {
      surnameInput.focus();
      return;
    }
    save.surname = surname.slice(0, 16);
    save.defeated = [];
    save.bossDefeats = 0;
    save.comprehensiveDefeated = false;
    save.difficulty = nameForm.querySelector('input[name="difficulty"]:checked').value;
    saveProgress();
    intro.hidden = true;
    adventure.hidden = false;
    startVillageStory();
  });

  document.getElementById('reset-game').addEventListener('click', resetAdventure);
  document.getElementById('help-toggle').addEventListener('click', showHelp);
  readMapStatus.addEventListener('click', function () {
    accessibleEvent.textContent = '';
    window.setTimeout(function () {
      accessibleEvent.textContent = accessibleStatus.textContent;
    }, 40);
  });
  tutorialReplay.addEventListener('click', showTutorial);
  difficultyToggle.addEventListener('click', toggleDifficulty);
  comprehensivePracticeLink.addEventListener('click', function (event) {
    if (save.defeated.length === BOSSES.length) return;
    event.preventDefault();
    announce('先分别击败三位知识之主，综合练习才会向你开启。');
  });
  document.getElementById('answer-action').addEventListener('click', openQuestion);
  document.getElementById('attack-action').addEventListener('click', attack);
  document.getElementById('interact-action').addEventListener('click', interact);
  leaveBattleAction.addEventListener('click', leaveBattle);
  Array.prototype.forEach.call(document.querySelectorAll('[data-move]'), function (control) {
    if (!window.PointerEvent) {
      control.addEventListener('click', function () { movePlayer(control.dataset.move); });
      return;
    }
    var activePointer = null;
    control.addEventListener('pointerdown', function (event) {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      activePointer = event.pointerId;
      control.setPointerCapture(event.pointerId);
      startHeldMovement('pointer-' + event.pointerId, control.dataset.move);
    });
    function releasePointer(event) {
      if (activePointer !== event.pointerId) return;
      activePointer = null;
      stopHeldMovement();
    }
    control.addEventListener('pointerup', releasePointer);
    control.addEventListener('pointercancel', releasePointer);
    control.addEventListener('click', function (event) {
      if (event.detail === 0) movePlayer(control.dataset.move);
    });
  });
  document.addEventListener('keydown', handleKey, true);
  document.addEventListener('keyup', function (event) {
    var releasedKey = event.code || event.key.toLowerCase();
    if (heldMovement === releasedKey) stopHeldMovement();
  }, true);
  window.addEventListener('blur', stopHeldMovement);
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  if (save.surname) {
    intro.hidden = true;
    adventure.hidden = false;
    village();
    if (save.comprehensiveDefeated) showEnding();
    else announce('存档已载入。走近村民并按 E 继续冒险。');
  } else {
    intro.hidden = false;
    adventure.hidden = true;
  }
  window.requestAnimationFrame(tick);
})();
