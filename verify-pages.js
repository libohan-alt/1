'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var directory = __dirname;
var root = path.resolve(directory, '..');
var rootHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var pageHtml = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
var game = fs.readFileSync(path.join(directory, 'game.js'), 'utf8');
var gameInput = fs.readFileSync(path.join(directory, 'game-input.js'), 'utf8');
var gameRenderer = fs.readFileSync(path.join(directory, 'game-renderer.js'), 'utf8');
var gameCss = fs.readFileSync(path.join(directory, 'game.css'), 'utf8');
var bundleExtraCss = fs.readFileSync(path.join(directory, 'bundle-extra.css'), 'utf8');
var quizMini = fs.readFileSync(path.join(directory, 'quiz-mini.js'), 'utf8');
var quizUi = fs.readFileSync(path.join(directory, 'quiz-ui.js'), 'utf8');
var engine = fs.readFileSync(path.join(directory, 'engine.js'), 'utf8');
var loader = fs.readFileSync(path.join(directory, 'data.js'), 'utf8');
var bundleFiles = [
  'engine.js',
  'data.js',
  'data-c1.js',
  'data-c2.js',
  'data-c3.js',
  'game-renderer.js',
  'game-input.js',
  'game.js',
  'quiz-ui.js',
  'quiz-mini.js'
];
var embeddedScripts = Array.from(rootHtml.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi));

function TestElement(tagName, text) {
  this.tagName = tagName;
  this.children = [];
  this.attributes = {};
  this.className = '';
  this.dataset = {};
  this.style = {};
  this.hidden = false;
  this.listeners = {};
  this._textContent = text || '';
  this.classList = { add: function () {}, remove: function () {} };
}
TestElement.prototype.appendChild = function (child) {
  this.children.push(child);
  return child;
};
TestElement.prototype.replaceChildren = function () {
  this.children = Array.prototype.slice.call(arguments);
};
TestElement.prototype.setAttribute = function (name, value) {
  this.attributes[name] = value;
};
TestElement.prototype.getAttribute = function (name) {
  return this.attributes[name];
};
TestElement.prototype.addEventListener = function (name, listener) {
  this.listeners[name] = listener;
};
TestElement.prototype.querySelector = function (selector) {
  if (selector === 'button' && this.tagName === 'button') return this;
  if (selector.charAt(0) === '.' &&
      this.className.split(/\s+/).indexOf(selector.slice(1)) >= 0) return this;
  for (var i = 0; i < this.children.length; i++) {
    var match = this.children[i].querySelector(selector);
    if (match) return match;
  }
  return null;
};
TestElement.prototype.focus = function () {};
Object.defineProperty(TestElement.prototype, 'textContent', {
  get: function () { return this._textContent; },
  set: function (value) {
    this._textContent = String(value);
    this.children = [];
  }
});
Object.defineProperty(TestElement.prototype, 'firstChild', {
  get: function () { return this.children[0] || null; }
});

function createRuntime(baseUri, assetDirectory) {
  var runtime = {
    scripts: [],
    context: null
  };
  var document = {
    baseURI: baseUri,
    currentScript: { src: new URL('data.js', baseUri).href },
    body: new TestElement('body'),
    createElement: function (tagName) { return new TestElement(tagName); },
    createTextNode: function (text) { return new TestElement('#text', text); },
    head: {
      appendChild: function (script) {
        runtime.scripts.push(script.src);
        setTimeout(function () {
          try {
            var file = path.join(assetDirectory, path.basename(new URL(script.src).pathname));
            var source = fs.readFileSync(file, 'utf8');
            new vm.Script(source, { filename: file }).runInContext(runtime.context);
            script.onload();
          } catch (error) {
            script.onerror(error);
          }
        }, 0);
        return script;
      }
    }
  };
  var context = {
    console: console,
    Math: Math,
    URL: URL,
    Promise: Promise,
    Date: Date,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    document: document
  };
  context.window = context;
  runtime.context = context;
  vm.createContext(context);
  return runtime;
}

function assertQuestionBank(id, questions) {
  assert(questions.length >= 1000, id + ' question bank should contain at least 1000 items');
  assert.strictEqual(new Set(questions.map(function (question) { return question.sent; })).size,
    questions.length, id + ' question bank should not contain duplicate sentences');
  questions.forEach(function (question) {
    assert.strictEqual(question.opts.length, 4, id + ' question should have four choices');
    assert(question.idx >= 0 && question.idx < question.opts.length, id + ' answer index is invalid');
    assert(question.why, id + ' question should include an explanation');
    assert(question.translation && question.translation.includes('___'),
      id + ' question should include a Chinese translation with its blank preserved');
    assert(!question.translation.includes('undefined'),
      id + ' question translation should not contain missing source text');
  });
}

async function verify() {
  assert.strictEqual(require('./build-bundle.js').buildBundle(true), false,
    'root bundle should be generated from the current web sources');
  assert.strictEqual(embeddedScripts.length, bundleFiles.length + 1,
    'root page should contain the bundled sources and its inline startup script');
  bundleFiles.forEach(function (file, index) {
    var source = fs.readFileSync(path.join(directory, file), 'utf8');
    assert.strictEqual(embeddedScripts[index][1].trim(), source.trim(),
      'root bundle is out of sync for ' + file);
    assert(rootHtml.includes('data-bundle="' + file + '"'),
      'root page should identify its bundled ' + file);
  });
  assert(!/<script\b[^>]*\bsrc\s*=/i.test(rootHtml),
    'root page should not load external scripts');
  assert(!/1\/data-c[123]\.js/.test(rootHtml),
    'root page should not request category files from the web version');
  assert(!rootHtml.includes("FOGBOUND_DATA_BASE = '1/'"),
    'root loader should not depend on the 1/ directory');
  assert(/function dialogueEntries\(lines, title\)/.test(game) &&
    /speaker: ''/.test(game) &&
    !/speaker: '旁白'/.test(game) &&
    /panel\.replaceChildren/.test(game),
    'dialogue should show narration without a label and update speaker panels');
  assert(gameCss.includes('@keyframes dialogue-exit') &&
    gameCss.includes('@keyframes dialogue-enter') &&
    rootHtml.includes('@keyframes dialogue-exit') &&
    rootHtml.includes('@keyframes dialogue-enter'),
    'both page variants should animate dialogue panels out and in');
  assert(pageHtml.includes('class="story-background"') &&
    rootHtml.includes('class="story-background"') &&
    !/class="story-background"\s+open/.test(pageHtml) &&
    !/class="story-background"\s+open/.test(rootHtml) &&
    /story-background\[open\] summary::after/.test(gameCss) &&
    game.includes('你是循着求救的灯火而来的旅人'),
    'both page variants should keep the story background collapsed behind its toggle');
  assert(/--ui-text-base:\s*clamp\([^;]*vmin/.test(gameCss) &&
    /--ui-control-height:\s*clamp\([^;]*vmin/.test(gameCss) &&
    /image-rendering:\s*auto/.test(gameCss) &&
    /--ui-text-base:\s*clamp\([^;]*vmin/.test(rootHtml),
    'non-grid interface sizing should respond to viewport dimensions in both page variants');
  assert(/function handleGameTouchMove\(event\)[\s\S]*closest\('\.overlay-card, \.help-card, \.quick-menu-panel'\)[\s\S]*event\.preventDefault\(\)/.test(gameInput) &&
    /addEventListener\('touchmove', handleGameTouchMove, \{ passive: false \}\)/.test(gameInput) &&
    /FogboundInput\.bind/.test(game) &&
    gameCss.includes('overscroll-behavior: contain'),
    'gameplay touch scrolling should be blocked while scrollable panels remain usable');
  assert(/event\.ctrlKey && event\.shiftKey/.test(game) &&
    /codeName === 'F2'[\s\S]*codeName === 'F3'[\s\S]*codeName === 'F4'[\s\S]*jumpToEnding\(\)/.test(game) &&
    /save\.defeated = BOSSES\.map/.test(game) &&
    /save\.comprehensiveDefeated = true/.test(game),
    'debug shortcuts should save post-boss progress and enter the completed ending');
  assert(/function hasClearedFog\(\)[\s\S]*BOSSES\.every/.test(game) &&
    /function drawFog\(\) \{\s*if \(hasClearedFog\(\)\) return;/.test(gameRenderer) &&
    /迷雾已散/.test(game),
    'fog should be removed and its status updated after all three individual bosses are defeated');
  assert(/if \(hasClearedFog\(\)\) walls\.add\(key\(2, 5\)\)/.test(game) &&
    /if \(hasClearedFog\(\)\) drawMemorialStone\(\)/.test(gameRenderer) &&
    /function drawMemorialStone\(\)/.test(gameRenderer) &&
    /if \(save\.comprehensiveDefeated\) \{\s*ctx\.fillStyle = '#e6dfc3'[\s\S]*save\.surname/.test(gameRenderer) &&
    /村庄出生点附近已立起纪念石碑/.test(game),
    'an uninscribed memorial should appear after individual bosses and receive the surname only after the final battle');
  assert(/button\('回村看看', 'primary-button', returnToVillage\)/.test(game) &&
    /function returnToVillage\(\)[\s\S]*player = \{ x: 2, y: 7/.test(game) &&
    /addBuilding\(8, 2, 2, 2, 'clocktower', null, '钟楼'\)/.test(game) &&
    /addBuilding\(13, 2, 2, 2, 'hall', null, '祠堂'\)/.test(game) &&
    /addBuilding\(18, 2, 2, 2, 'temple', null, '庙宇'\)/.test(game) &&
    gameCss.includes('.epilogue-actions') && rootHtml.includes('.epilogue-actions'),
    'ending should offer a return-to-village action and landmarks should be visible in the village');
  assert(/FogboundRenderer\.create/.test(game) &&
    /global\.FogboundRenderer/.test(gameRenderer) &&
    /global\.FogboundInput = \{ bind: bindGameInput \}/.test(gameInput) &&
    /game-renderer\.js/.test(pageHtml) && /game-input\.js/.test(pageHtml),
    'canvas rendering and gameplay input bindings should be isolated in their own modules');
  assert(/function ensureStaticMap\(\)[\s\S]*JSON\.stringify\([\s\S]*Array\.from\(walls\)/.test(gameRenderer) &&
    /ensureStaticMap\(\)\) ctx\.drawImage\(staticCanvas, 0, 0\)/.test(gameRenderer),
    'unchanged map layers should be drawn from a cached offscreen canvas');
  assert(/function shouldRunAnimation\(\)[\s\S]*!adventure\.hidden[\s\S]*visibilityState !== 'hidden'/.test(game) &&
    /function pauseAnimationForHiddenPage\(\)[\s\S]*stopAnimationLoop\(\)[\s\S]*startAnimationLoop\(\)/.test(game) &&
    /addEventListener\('visibilitychange', pauseAnimationForHiddenPage\)/.test(game),
    'the animation loop should pause outside gameplay and while the document is hidden');
  assert(!/font-size:\s*(?:12|13|14)px/.test(gameCss),
    'small game interface text should use the readable responsive type scale');
  assert(bundleExtraCss.includes('.single-quiz-overlay') &&
    rootHtml.includes('.single-quiz-overlay'),
    'standalone quiz styles should remain available in the generated bundle');
  var renderRuntime = createRuntime('http://local.test/1/', directory);
  renderRuntime.context.performance = { now: function () { return 100; } };
  new vm.Script(gameRenderer, { filename: 'game-renderer.js' }).runInContext(renderRuntime.context);
  var gradient = { addColorStop: function () {} };
  var cachedMapFillCount = 0;
  var cachedMapContext = new Proxy({}, {
    get: function (target, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') {
        return function () { return gradient; };
      }
      if (key === 'fillRect') return function () { cachedMapFillCount++; };
      return function () {};
    },
    set: function () { return true; }
  });
  var fakeCanvas = {
    width: 0,
    height: 0,
    getContext: function () { return cachedMapContext; }
  };
  renderRuntime.context.document.createElement = function (tagName) {
    return tagName === 'canvas' ? fakeCanvas : new TestElement(tagName);
  };
  var renderContext = new Proxy({}, {
    get: function (target, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') {
        return function () { return gradient; };
      }
      return function () {};
    },
    set: function () { return true; }
  });
  var fogCleared = true;
  var renderFrame = {
    ctx: renderContext,
    TILE: 40,
    COLS: 22,
    ROWS: 15,
    BASE_FOG_RADIUS: 4,
    FOG_RADIUS_PER_BOSS: .75,
    DIRECTIONS: { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } },
    VILLAGE_NPCS: [{ x: 3, y: 7, name: '村民', color: '#ccc' }],
    scene: 'village',
    player: { x: 2, y: 7, facing: 'right' },
    enemies: [{ x: 5, y: 5, color: '#a44', alive: true, hp: 3, maxHp: 5, kind: 'boss', name: '试炼者' }],
    traps: [],
    portals: [],
    walls: new Set(),
    buildings: [{ x: 2, y: 3, width: 2, height: 2, style: 'ruin',
      effect: { kind: 'blessing', x: 2, y: 3, icon: '+' } }],
    usedBuildingEffects: new Set(),
    villageBlessingClaimed: false,
    runner: null,
    save: { comprehensiveDefeated: true, surname: '雾', bossDefeats: 3 },
    swordEffects: [],
    mode: 'village',
    viewportWidth: 400,
    viewportHeight: 700,
    pixelRatio: 1,
    tileScale: 1,
    closestNpc: function () { return null; },
    hasClearedFog: function () { return fogCleared; }
  };
  var render = renderRuntime.context.FogboundRenderer.create(function () { return renderFrame; });
  render();
  var firstMapFillCount = cachedMapFillCount;
  assert(firstMapFillCount > 0, 'first render should populate the static map cache');
  render();
  assert.strictEqual(cachedMapFillCount, firstMapFillCount,
    'unchanged consecutive frames should reuse the static map cache');
  fogCleared = false;
  render();
  renderFrame.scene = 'arena';
  render();
  assert(cachedMapFillCount > firstMapFillCount,
    'changing the scene should rebuild the static map cache');
  var inputRuntime = createRuntime('http://local.test/1/', directory);
  var inputListeners = {};
  inputRuntime.context.document.querySelectorAll = function () { return []; };
  inputRuntime.context.document.addEventListener = function (name, listener) {
    inputListeners[name] = listener;
  };
  inputRuntime.context.addEventListener = function (name, listener) {
    inputListeners['window:' + name] = listener;
  };
  new vm.Script(gameInput, { filename: 'game-input.js' }).runInContext(inputRuntime.context);
  var gameplayActive = { hidden: false };
  var keyHandler = function () {};
  inputRuntime.context.FogboundInput.bind({
    adventure: gameplayActive,
    handleKey: keyHandler,
    movePlayer: function () {},
    startHeldMovement: function () {},
    stopHeldMovement: function () {},
    getHeldMovement: function () { return null; }
  });
  assert.strictEqual(inputListeners.keydown, keyHandler,
    'input module should bind the core keyboard action callback');
  var blockedTouch = false;
  inputListeners.touchstart({ touches: [{ clientY: 100 }] });
  inputListeners.touchmove({
    cancelable: true,
    touches: [{ clientY: 90 }],
    target: { closest: function () { return null; } },
    preventDefault: function () { blockedTouch = true; }
  });
  assert(blockedTouch, 'gameplay touch movement should prevent page scrolling');
  var scrollPanel = { scrollHeight: 200, clientHeight: 100, scrollTop: 0 };
  var panelTouchBlocked = false;
  inputListeners.touchstart({ touches: [{ clientY: 100 }] });
  inputListeners.touchmove({
    cancelable: true,
    touches: [{ clientY: 90 }],
    target: { closest: function () { return scrollPanel; } },
    preventDefault: function () { panelTouchBlocked = true; }
  });
  assert(!panelTouchBlocked, 'scrollable overlay content should remain scrollable');

  var gameIds = Array.from(game.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g))
    .map(function (match) { return match[1]; });
  [rootHtml, pageHtml].forEach(function (html, index) {
    var pageName = index ? '1/' : 'root ';
    var idList = Array.from(html.matchAll(/\bid=['"]([^'"]+)['"]/g))
      .map(function (match) { return match[1]; });
    var ids = new Set(idList);
    assert.strictEqual(ids.size, idList.length, pageName + 'page contains duplicate IDs');
    assert(html.includes('id="accessible-status" class="visually-hidden" aria-live="off"'),
      pageName + 'page should keep map status out of the continuous live region');
    gameIds.forEach(function (id) {
      assert(ids.has(id), pageName + 'page is missing #' + id);
    });
  });
  ['two.html', 'three.html', 'four.html', 'five.html'].forEach(function (file) {
    var html = fs.readFileSync(path.join(directory, file), 'utf8');
    assert(!/data-c[123]\.js/.test(html), file + ' should request categories through the lazy loader');
  });

  var runtime = createRuntime('http://local.test/1/', directory);
  new vm.Script(engine, { filename: 'engine.js' }).runInContext(runtime.context);
  new vm.Script(loader, { filename: 'data.js' }).runInContext(runtime.context);
  new vm.Script(quizUi, { filename: 'quiz-ui.js' }).runInContext(runtime.context);
  new vm.Script(quizMini, { filename: 'quiz-mini.js' }).runInContext(runtime.context);
  assert.strictEqual(JSON.stringify(runtime.context.FogboundData.loadedCategories()), '[]',
    'loading the shared loader should not generate any categories');
  assert.deepStrictEqual(runtime.scripts, [], 'loading the shared loader should not fetch category scripts');

  var firstC2 = runtime.context.FogboundData.loadCategory('c2');
  var secondC2 = runtime.context.FogboundData.loadCategory('c2');
  var c2Items = await firstC2;
  assert.strictEqual(await secondC2, c2Items, 'concurrent category requests should share the same bank');
  assert.strictEqual(JSON.stringify(runtime.context.FogboundData.loadedCategories()), '["c2"]',
    'requesting one category should generate only that category');
  assert.strictEqual(runtime.scripts.length, 1, 'concurrent requests should fetch one category script');
  assert(/data-c2\.js$/.test(runtime.scripts[0]), 'category loader should fetch only the requested topic');
  var invalidCategoryError = await runtime.context.FogboundData.loadCategory('unknown')
    .then(function () { return null; }, function (error) { return error; });
  assert(invalidCategoryError && /unknown/.test(invalidCategoryError.message),
    'invalid categories should reject with a clear error');

  var failedRuntime = createRuntime('http://local.test/1/', path.join(directory, 'missing-assets'));
  new vm.Script(loader, { filename: 'data.js' }).runInContext(failedRuntime.context);
  var failedLoad = await failedRuntime.context.FogboundData.loadCategory('c1')
    .then(function () { return null; }, function (error) { return error; });
  assert(failedLoad && /无法加载题库 c1/.test(failedLoad.message),
    'failed script requests should reject with an actionable error');
  await failedRuntime.context.FogboundData.loadCategory('c1')
    .then(function () { assert.fail('a failed category load should not silently succeed'); }, function () {});
  assert.strictEqual(failedRuntime.scripts.length, 2,
    'a failed request should clear pending state so users can retry');

  var banks = await runtime.context.FogboundData.loadCategories(['c1', 'c2', 'c3']);
  ['c1', 'c2', 'c3'].forEach(function (id) { assertQuestionBank(id, banks[id]); });
  assert.strictEqual(
    JSON.stringify(Array.from(runtime.context.FogboundData.loadedCategories()).sort()),
    JSON.stringify(['c1', 'c2', 'c3']),
    'all categories should be cached after explicit requests'
  );

  var categories = ['c1', 'c2', 'c3'].map(function (id) { return banks[id]; });
  var originalLengths = categories.map(function (items) { return items.length; });
  var sample = runtime.context.Quiz.sampleBalanced(categories, 10);
  assert.strictEqual(sample.length, 10, 'balanced sample should contain ten questions');
  assert.strictEqual(new Set(sample).size, 10, 'balanced sample should not repeat questions');
  var categoryCounts = categories.map(function (items) {
    return sample.filter(function (question) { return items.indexOf(question) >= 0; }).length;
  });
  assert.deepStrictEqual(categoryCounts.slice().sort(), [3, 3, 4],
    'ten questions should be split 4/3/3');
  assert.deepStrictEqual(categories.map(function (items) { return items.length; }), originalLengths,
    'sampling must not mutate the source banks');

  var practiceRuntime = createRuntime('http://local.test/1/', directory);
  new vm.Script(engine, { filename: 'engine.js' }).runInContext(practiceRuntime.context);
  new vm.Script(loader, { filename: 'data.js' }).runInContext(practiceRuntime.context);
  new vm.Script(quizUi, { filename: 'quiz-ui.js' }).runInContext(practiceRuntime.context);
  new vm.Script(quizMini, { filename: 'quiz-mini.js' }).runInContext(practiceRuntime.context);
  var practice = practiceRuntime.context.Quiz.create(new TestElement('main'), {
    type: 'c2',
    rounds: 1
  });
  assert.strictEqual(practice.bank.length, 0, 'practice creation should not synchronously generate a bank');
  var practiceError = null;
  practice.start().catch(function (error) { practiceError = error; });
  await new Promise(function (resolve) { setTimeout(resolve, 25); });
  assert.strictEqual(practiceError, null, 'the selected category should load before rendering a question');
  assert.strictEqual(practice.bank.length, 1300, 'practice should generate its selected bank on demand');
  assert.strictEqual(JSON.stringify(practiceRuntime.context.FogboundData.loadedCategories()), '["c2"]',
    'a focused practice session should not generate other categories');

  var comprehensiveRuntime = createRuntime('http://local.test/1/', directory);
  new vm.Script(engine, { filename: 'engine.js' }).runInContext(comprehensiveRuntime.context);
  new vm.Script(loader, { filename: 'data.js' }).runInContext(comprehensiveRuntime.context);
  new vm.Script(quizUi, { filename: 'quiz-ui.js' }).runInContext(comprehensiveRuntime.context);
  new vm.Script(quizMini, { filename: 'quiz-mini.js' }).runInContext(comprehensiveRuntime.context);
  var comprehensive = comprehensiveRuntime.context.Quiz.create(new TestElement('main'), {
    type: 'all',
    rounds: 10,
    timeLimit: 0
  });
  var comprehensiveError = null;
  comprehensive.start().catch(function (error) { comprehensiveError = error; });
  await new Promise(function (resolve) { setTimeout(resolve, 40); });
  assert.strictEqual(comprehensiveError, null, 'comprehensive practice should load all categories');
  assert.strictEqual(comprehensive.bank.length, 3840,
    'comprehensive practice should combine all the existing questions');
  assert.strictEqual(
    JSON.stringify(Array.from(comprehensiveRuntime.context.FogboundData.loadedCategories()).sort()),
    JSON.stringify(['c1', 'c2', 'c3']),
    'comprehensive practice should load all categories only when it starts'
  );

  var sampleQuestion = banks.c1[0];
  var questionHost = new TestElement('main');
  var questionView = runtime.context.QuizUI.renderQuestion(
    questionHost, sampleQuestion, 0, 1, null, 0
  );
  var translationToggle = questionView.root.children.filter(function (child) {
    return child.className === 'quiz-translation-toggle';
  })[0];
  var translationText = questionView.root.children.filter(function (child) {
    return child.className === 'quiz-translation';
  })[0];
  assert(translationToggle && translationText && translationText.hidden,
    'standalone translation should start hidden behind its control');
  translationToggle.listeners.click();
  assert.strictEqual(translationText.hidden, false, 'translation control should reveal its text');
  assert.strictEqual(translationToggle.getAttribute('aria-expanded'), 'true',
    'translation control should announce its expanded state');
  assert(translationText.textContent.includes('___'), 'revealed translation should keep the blank');
  var summaryHost = new TestElement('main');
  runtime.context.QuizUI.renderSummary(summaryHost, 0, 1, [{
    sent: sampleQuestion.sent,
    translation: sampleQuestion.translation,
    picked: '未作答',
    answer: sampleQuestion.opts[sampleQuestion.idx],
    why: sampleQuestion.why
  }], false, function () {});
  assert(summaryHost.querySelector('.quiz-review-translation'),
    'practice review should display the saved translation');

  assert(/FogboundData\.loadCategory\('c1'\)/.test(game),
    'the tutorial should request only its topic when it is reached');
  assert(/FogboundData\.loadCategory\(bossId\)/.test(game),
    'the game should load a topic only when that boss is challenged');
  assert(/FogboundData\.loadCategories\(ids\)/.test(quizMini),
    'practice should load only the selected topic categories');
  assert(/difficulty: data\.difficulty === 'easy' \? 'easy' : 'standard'/.test(game),
    'legacy saves should default to standard difficulty');
  assert(/function continueTutorialAfterMove/.test(game) &&
    /引导练习 3\/3 · 不计分/.test(game),
    'the interactive tutorial should include practical movement and an unscored question');
  assert(/recovery:/.test(game), 'village characters should have post-victory story branches');

  var rootRuntime = createRuntime('http://local.test/', directory);
  rootRuntime.context.document.currentScript.src = '';
  bundleFiles.slice(0, 5).forEach(function (file, index) {
    new vm.Script(embeddedScripts[index][1], { filename: 'root-' + file })
      .runInContext(rootRuntime.context);
  });
  assert.strictEqual(JSON.stringify(rootRuntime.context.FogboundData.loadedCategories()), '[]',
    'the root page should not eagerly load a category');
  var rootC3 = await rootRuntime.context.FogboundData.loadCategory('c3');
  assert.strictEqual(rootC3.length, banks.c3.length, 'root embedded loader should generate the same category');
  assert.deepStrictEqual(rootRuntime.scripts, [],
    'root page should run without requesting any external category files');

  console.log('Verified generated scripts/styles, isolated renderer and input modules, gameplay scrolling, deferred category generation, and balanced question banks.');
}

verify().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
