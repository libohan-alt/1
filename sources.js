'use strict';

/* Single source of truth for the script and stylesheet load order.

   Both the web page (1/index.html) and the generated standalone bundle
   (../index.html) load these files in this exact order, and build-bundle.js
   embeds them in this order. verify-pages.js reads this list so the checks
   always follow the real load order. */

var scripts = [
  'engine.js',
  'data.js',
  'data-c1.js',
  'data-c2.js',
  'data-c3.js',
  'game-content.js',
  'game-world.js',
  'game-dialogue.js',
  'game-help.js',
  'game-tutorial.js',
  'game-village-ui.js',
  'game-battle-engine.js',
  'game-questions.js',
  'game-first-person-art.js',
  'game-first-person.js',
  'game-renderer-paint.js',
  'game-renderer.js',
  'game-input.js',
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
  'game-main.js',
  'quiz-ui.js',
  'quiz-mini.js'
];

var styles = [
  'game.css',
  'game-map.css',
  'game-overlay.css',
  'game-responsive.css',
  'game-menu.css',
  'game-typography.css',
  'game-device.css',
  'game-high-contrast.css',
  'quiz.css',
  'quiz-theme.css',
  'bundle-extra.css'
];

module.exports = {
  scripts: scripts,
  styles: styles,
  // 1/index.html 只直接加载游戏页脚本：三个题库分类由 data.js 按需加载，
  // 练习页脚本（quiz-ui.js / quiz-mini.js）由 two–five.html 各自加载。
  pageScripts: scripts.filter(function (file) {
    return file.indexOf('data-c') !== 0 && file !== 'quiz-ui.js' && file !== 'quiz-mini.js';
  }),
  pageStyles: ['game.css', 'game-map.css', 'game-overlay.css', 'game-responsive.css',
    'game-menu.css', 'game-typography.css', 'game-device.css', 'game-high-contrast.css']
};
