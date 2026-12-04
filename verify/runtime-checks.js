'use strict';

/* 运行时检查：用 Node 的 vm + DOM 桩加载真实的渲染器、输入模块、题库加载器与
   练习流程，验证拆分后的模块仍然按同一接口工作。 */

var assert = require('assert');
var path = require('path');
var vm = require('vm');

var support = require('./support');
var sources = support.sources;
var createRuntime = support.createRuntime;
var TestElement = support.TestElement;
var assertQuestionBank = support.assertQuestionBank;
var read = support.read;

var directory = sources.directory;

module.exports = async function runtimeChecks() {
  var engine = sources.engine;
  var loader = sources.loader;
  var quizUi = sources.quizUi;
  var quizMini = sources.quizMini;
  var gameInput = sources.gameInput;
  var bundleFiles = sources.bundleFiles;
  var embeddedScripts = sources.embeddedScripts;

  var renderRuntime = createRuntime('http://local.test/1/', directory);
  renderRuntime.context.performance = { now: function () { return 100; } };
  new vm.Script(read('game-first-person-art.js'), { filename: 'game-first-person-art.js' })
    .runInContext(renderRuntime.context);
  new vm.Script(read('game-first-person.js'), { filename: 'game-first-person.js' })
    .runInContext(renderRuntime.context);
  new vm.Script(read('game-renderer-paint.js'), { filename: 'game-renderer-paint.js' })
    .runInContext(renderRuntime.context);
  new vm.Script(read('game-renderer.js'), { filename: 'game-renderer.js' })
    .runInContext(renderRuntime.context);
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
  var firstPersonFillCount = 0;
  var firstPersonClipCount = 0;
  var renderContext = new Proxy({}, {
    get: function (target, key) {
      if (Object.prototype.hasOwnProperty.call(target, key)) return target[key];
      if (key === 'createLinearGradient' || key === 'createRadialGradient') {
        return function () { return gradient; };
      }
      if (key === 'clip') return function () { firstPersonClipCount++; };
      if (key === 'fillRect') return function () { firstPersonFillCount++; };
      return function () {};
    },
    set: function (target, key, value) {
      target[key] = value;
      return true;
    }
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
    closestInteractionTarget: function () { return null; },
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
  renderFrame.is3DMode = true;
  renderFrame.cameraYaw = 0;
  renderFrame.cameraPitch = 0;
  renderFrame.scene = 'village';
  renderFrame.player = { x: 2, y: 7, facing: 'right' };
  renderFrame.walls = new Set();
  renderFrame.VILLAGE_NPCS = [{ x: 4, y: 7, name: '阿砚', color: '#c18e68' }];
  var facadeTextureColumns = [];
  renderContext.drawImage = function (texture, sourceX) {
    firstPersonClipCount++;
    facadeTextureColumns.push(sourceX);
  };
  var actorRectangles = [];
  renderContext.fillRect = function (x, y, width, height) {
    actorRectangles.push({ x: x, y: y, width: width, height: height });
    firstPersonFillCount++;
  };
  render();
  assert(firstPersonFillCount > 0, '3D mode should render a first-person Canvas frame');
  assert(actorRectangles.some(function (rect) {
    return rect.width > 30 && rect.height > 30;
  }), 'nearby village characters should be rendered at visible first-person scale');
  var npcNameDrawn = false;
  renderContext.fillText = function (text) {
    if (text === '阿砚') npcNameDrawn = true;
  };
  render();
  assert(npcNameDrawn, 'nearby village characters should show their names in first-person view');
  var art = renderRuntime.context.FogboundFirstPersonArt;
  assert.notStrictEqual(art.firstPersonAccent({ topicId: 'c1' }, false),
    art.firstPersonAccent({ topicId: 'c2' }, false),
    'different boss topics should use distinct 3D costume accents');
  renderFrame.scene = 'arena';
  renderFrame.VILLAGE_NPCS = [];
  renderFrame.buildings = [];
  renderFrame.player = { x: 2, y: 7, facing: 'right' };
  renderFrame.enemies = [{
    x: 4, y: 7, color: '#b04e52', alive: true, hp: 8, maxHp: 10,
    kind: 'boss', topicId: 'c1', name: '时序之主',
    attackEffect: { started: 50, duration: 620 },
    hitEffect: { started: 90, duration: 230 }
  }];
  renderFrame.walls = new Set();
  renderContext.rotate = function (angle) {
    if (!renderContext.rotations) renderContext.rotations = [];
    renderContext.rotations.push(angle);
  };
  renderContext.scale = function () {
    renderContext.hitScales = (renderContext.hitScales || 0) + 1;
  };
  renderContext.hitScales = 0;
  renderContext.rotations = [];
  render();
  assert(renderContext.rotations.some(function (angle) {
    return angle < -.02 && angle > -.05;
  }), 'boss attack charge should animate its first-person character pose');
  assert(renderContext.hitScales > 0,
    'recently hit enemies should briefly show an impact reaction');
  renderFrame.scene = 'village';
  renderFrame.VILLAGE_NPCS = [{ x: 4, y: 7, name: '阿砚', color: '#c18e68', id: 'mentor' }];
  renderFrame.walls = new Set(['4,6', '4,7']);
  renderFrame.buildings = [{ x: 4, y: 6, width: 1, height: 2, style: 'temple', name: '庙宇' }];
  renderFrame.player = { x: 2, y: 7, facing: 'right' };
  renderFrame.cameraYaw = 0;
  var facadeDrawCount = firstPersonClipCount;
  render();
  assert.strictEqual(firstPersonClipCount, facadeDrawCount,
    'a non-selected building face should remain untextured');
  renderFrame.player = { x: 4, y: 4, facing: 'down' };
  renderFrame.cameraYaw = Math.PI / 2;
  facadeTextureColumns = [];
  render();
  assert(firstPersonClipCount > facadeDrawCount,
    'the exposed first-person building face should render architecture from wall-hit texture coordinates');
  assert(facadeTextureColumns.length > 1 &&
    facadeTextureColumns[0] < facadeTextureColumns[facadeTextureColumns.length - 1],
    'building facade text should read left-to-right from the selected viewing side');
  firstPersonFillCount = 0;
  renderFrame.viewportWidth = 1800;
  render();
  assert(firstPersonFillCount < 5000,
    '3D ray casting should cap horizontal resolution for responsive rendering');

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
};
