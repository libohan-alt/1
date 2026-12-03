'use strict';

/* 单元级检查：每个 create(app) 单元都能只带最小依赖独立加载并调用，
   不依赖其它单元先初始化，也不依赖页面。 */

var assert = require('assert');
var vm = require('vm');

var support = require('./support');
var sources = support.sources;

function createContext(extra) {
  var context = {
    console: console,
    Set: Set,
    Map: Map,
    Math: Math,
    Object: Object,
    Array: Array,
    Number: Number,
    String: String,
    JSON: JSON,
    Date: Date,
    Promise: Promise,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    document: {
      createElement: function (tagName) {
        return {
          tagName: tagName,
          className: '',
          textContent: '',
          hidden: false,
          children: [],
          appendChild: function (child) { this.children.push(child); return child; },
          setAttribute: function () {},
          addEventListener: function () {},
          remove: function () {}
        };
      }
    }
  };
  context.window = context;
  Object.assign(context, extra || {});
  vm.createContext(context);
  return context;
}

function load(context, file) {
  new vm.Script(support.read(file), { filename: file }).runInContext(context);
}

module.exports = function unitChecks() {
  var context = createContext({
    localStorage: {
      getItem: function () { return null; },
      setItem: function () {},
      removeItem: function () {}
    },
    innerWidth: 1000,
    innerHeight: 800,
    performance: { now: function () { return 100; } },
    FogboundBattleEngine: { create: function () { return {}; } },
    FogboundRenderer: { create: function () { return function () {}; } }
  });

  load(context, 'game-content.js');
  load(context, 'game-config.js');
  load(context, 'game-store.js');
  load(context, 'game-geometry.js');
  load(context, 'game-ui.js');
  load(context, 'game-hud.js');
  load(context, 'game-village.js');
  load(context, 'game-battle.js');
  load(context, 'game-ending.js');
  load(context, 'game-loop.js');
  load(context, 'game-keys.js');

  var config = context.FogboundConfig.create(context.FogboundGameContent);
  var app = {
    content: context.FogboundGameContent,
    config: config,
    dom: { chapterTitle: { textContent: '' }, saveNote: { textContent: '' } },
    store: null,
    geometry: null,
    ui: null,
    hud: null,
    village: null,
    battle: null,
    ending: null,
    loop: null,
    keys: null,
    help: { show: function () {}, close: function () {}, isOpen: function () { return false; }, getPanel: function () { return null; } },
    questions: { openQuestion: function () {}, answer: function () {} },
    tutorial: { getStage: function () { return null; } },
    dialogueUi: { show: function () {}, createPanel: function () {}, transitionPanel: function () {} },
    villageUi: {},
    world: {
      createVillageMap: function () { return { walls: new Set(), buildings: [] }; },
      createArenaMap: function () { return { walls: new Set(), buildings: [] }; }
    }
  };

  app.store = context.FogboundStore.create(app);
  app.geometry = context.FogboundGeometry.create(app);
  app.ui = context.FogboundUi.create(app);
  app.hud = context.FogboundHud.create(app);
  app.village = context.FogboundVillage.create(app);
  app.battle = context.FogboundBattle.create(app);
  app.ending = context.FogboundEnding.create(app);
  app.loop = context.FogboundLoop.create(app);
  app.keys = context.FogboundKeys.create(app);

  var expectations = {
    config: ['SAVE_KEY', 'TILE', 'COLS', 'ROWS', 'bosses', 'directions', 'npcs', 'getBoss'],
    store: ['state', 'saveProgress', 'saveActiveBattle', 'restoreActiveBattle', 'isEasyMode', 'hasClearedFog'],
    geometry: ['key', 'blocked', 'npcAt', 'enemyAt', 'touchDirectionTo3D', 'directionFromYaw', 'relativeMoveVector'],
    ui: ['element', 'button', 'appendTranslationControl', 'openOverlay'],
    hud: ['announce', 'setMode', 'updateHud', 'updateTaskNavigation', 'toggleDifficulty'],
    village: ['village', 'interact', 'showSelection', 'closestInteractionTarget', 'createArenaMap'],
    battle: ['startBattle', 'movePlayer', 'attack', 'failBattle', 'updateBattle', 'updateRunner'],
    ending: ['showEnding', 'resetAdventure'],
    loop: ['draw', 'resizeCanvas', 'startAnimationLoop', 'pauseAnimationForHiddenPage', 'startHeldMovement'],
    keys: ['handleKey']
  };

  Object.keys(expectations).forEach(function (unit) {
    expectations[unit].forEach(function (name) {
      assert(app[unit] && app[unit][name] !== undefined,
        'unit ' + unit + ' should expose ' + name);
    });
  });

  assert.strictEqual(app.store.state.mode, 'intro', 'store should own the initial mode');
  assert.strictEqual(app.store.isEasyMode(), false, 'standard mode should be the default');
  assert.strictEqual(app.store.currentModeLabel(), '标准', 'difficulty label should match the save');
  assert.strictEqual(app.geometry.key(2, 3), '2,3', 'geometry should build map keys');
  assert.strictEqual(app.geometry.blocked(0, 0), true, 'geometry should block map borders');
  assert.strictEqual(app.geometry.blocked(2, 7), false, 'geometry should allow open tiles');
  assert.strictEqual(app.geometry.touchDirectionTo3D('up'), 'forward',
    'touch directions should map to 3D movement');
  var node = app.ui.element('p', 'demo', 'hello');
  assert.strictEqual(node.className, 'demo', 'ui should build elements with classes');
  assert.strictEqual(node.textContent, 'hello', 'ui should build elements with text');
  assert.strictEqual(app.config.getBoss('c2').id, 'c2', 'config should resolve bosses by id');

  app.hud.setMode = function (next) { app.store.state.mode = next; };
  app.hud.updateHud = function () {};
  app.hud.updateSightLabel = function () {};
  app.hud.announce = function () {};
  app.loop.draw = function () {};
  app.village.createArenaMap = function () {};

  app.store.state.save.activeBattle = {
    bossIds: ['c1'],
    isFinal: false,
    knowledge: 2,
    player: { x: 3, y: 4, facing: 'left' },
    cameraYaw: 0,
    cameraPitch: 0,
    enemies: [{ id: 'boss-c1-0', topicId: 'c1', kind: 'boss', name: '时序之主', x: 5, y: 5, hp: 20, maxHp: 20 }],
    battleLog: [],
    shield: 0,
    exposed: 0,
    trapWard: false
  };
  var restored = app.store.restoreActiveBattle();
  assert.strictEqual(restored, true, 'store should restore a saved battle on demand');
  assert.strictEqual(app.store.state.mode, 'battle', 'restore should switch to battle mode');
  assert.deepStrictEqual(app.store.state.battleBosses, ['c1'], 'restore should keep the boss group');
  assert.strictEqual(app.store.state.knowledge, 2, 'restore should keep saved knowledge');
  assert.strictEqual(app.store.state.player.x, 3, 'restore should keep the saved position');
};
