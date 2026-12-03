'use strict';

/* 验证脚本共用的源码读取、DOM 桩与断言工具。

   所有源码内容都从 sources.js 的清单推导：拆分后的控制器、渲染器、样式表会按
   真实加载顺序拼接后再做内容断言，因此断言可以继续针对“完整源码”书写。 */

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var directory = path.resolve(__dirname, '..');
var root = path.resolve(directory, '..');
var manifest = require(path.join(directory, 'sources.js'));

var CONTROLLER_FILES = [
  'game-config.js',
  'game-store.js',
  'game-geometry.js',
  'game-ui.js',
  'game-hud.js',
  'game-village.js',
  'game-battle.js',
  'game-ending.js',
  'game-loop.js',
  'game-keys.js',
  'game-main.js'
];

var FIRST_PERSON_FILES = ['game-first-person-art.js', 'game-first-person.js'];
var RENDERER_FILES = ['game-renderer-paint.js', 'game-renderer.js'];

var GAME_STYLE_FILES = [
  'game.css',
  'game-map.css',
  'game-overlay.css',
  'game-responsive.css',
  'game-menu.css',
  'game-typography.css',
  'game-device.css',
  'game-high-contrast.css'
];

var QUIZ_STYLE_FILES = ['quiz.css', 'quiz-theme.css'];

function read(file) {
  return fs.readFileSync(path.join(directory, file), 'utf8');
}

function concat(files) {
  return files.map(read).join('\n');
}

var pageHtml = read('index.html');
var rootHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var embeddedScripts = Array.from(rootHtml.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi));

var sources = {
  directory: directory,
  scripts: manifest.scripts,
  styles: manifest.styles,
  pageScripts: manifest.pageScripts,
  pageStyles: manifest.pageStyles,
  quizStyleFiles: QUIZ_STYLE_FILES,
  pageHtml: pageHtml,
  rootHtml: rootHtml,
  embeddedScripts: embeddedScripts,
  bundleFiles: manifest.scripts,
  game: concat(CONTROLLER_FILES),
  gameContent: read('game-content.js'),
  gameWorld: read('game-world.js'),
  gameDialogue: read('game-dialogue.js'),
  gameHelp: read('game-help.js'),
  gameTutorial: read('game-tutorial.js'),
  gameVillageUi: read('game-village-ui.js'),
  gameBattle: read('game-battle-engine.js'),
  gameQuestions: read('game-questions.js'),
  gameFirstPerson: concat(FIRST_PERSON_FILES),
  gameRenderer: concat(RENDERER_FILES),
  gameInput: read('game-input.js'),
  gameCss: concat(GAME_STYLE_FILES),
  quizCss: concat(QUIZ_STYLE_FILES),
  bundleExtraCss: read('bundle-extra.css'),
  quizMini: read('quiz-mini.js'),
  quizUi: read('quiz-ui.js'),
  engine: read('engine.js'),
  loader: read('data.js'),
  read: read
};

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
TestElement.prototype.querySelectorAll = function () {
  return [];
};
TestElement.prototype.contains = function (node) {
  return node === this;
};
TestElement.prototype.focus = function () {};
TestElement.prototype.remove = function () {};
Object.defineProperty(TestElement.prototype, 'firstChild', {
  get: function () { return this.children[0] || null; }
});
Object.defineProperty(TestElement.prototype, 'textContent', {
  get: function () { return this._textContent; },
  set: function (value) {
    this._textContent = String(value);
    this.children = [];
  }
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
    addEventListener: function () {},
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

module.exports = {
  sources: sources,
  read: read,
  TestElement: TestElement,
  createRuntime: createRuntime,
  assertQuestionBank: assertQuestionBank
};
