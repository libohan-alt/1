/* Injected at the end of <body> by tools/smoke.js.
   Drives a fixed scenario through the game, records a compact trace, and posts
   it to the runner so the same run before and after a refactor can be compared. */
(function () {
  'use strict';

  var trace = [];
  var errors = window.__smokeErrors || [];
  var STEP_DELAY = 560;

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function find(selector) {
    return document.querySelector(selector);
  }

  function textOf(selector) {
    var node = find(selector);
    return node ? node.textContent.trim() : '';
  }

  function overlayTitle() {
    var node = find('.game-overlay .overlay-title');
    return node ? node.textContent.trim() : '';
  }

  function mode() {
    return document.body.dataset.mode || '';
  }

  function hash(text) {
    var value = 2166136261;
    for (var index = 0; index < text.length; index++) {
      value ^= text.charCodeAt(index);
      value = Math.imul(value, 16777619);
    }
    return (value >>> 0).toString(16);
  }

  function canvasHash() {
    var canvas = document.getElementById('world');
    if (!canvas || typeof canvas.toDataURL !== 'function') return 'none';
    try {
      return hash(canvas.toDataURL());
    } catch (error) {
      return 'error';
    }
  }

  function snap(tag) {
    trace.push({
      tag: tag,
      mode: mode(),
      chapter: textOf('#chapter-label'),
      title: textOf('#chapter-title'),
      event: textOf('#event-log'),
      overlay: overlayTitle(),
      help: find('.help-overlay') ? 'open' : 'closed',
      knowledge: textOf('#knowledge-count'),
      progress: textOf('#boss-progress'),
      buttons: document.querySelectorAll('.game-overlay button, .help-overlay button').length,
      canvas: canvasHash()
    });
  }

  function dispatch(type, key, code, modifiers) {
    modifiers = modifiers || {};
    document.dispatchEvent(new KeyboardEvent(type, {
      key: key,
      code: code || '',
      bubbles: true,
      cancelable: true,
      ctrlKey: modifiers.ctrlKey === true,
      shiftKey: modifiers.shiftKey === true,
      altKey: false,
      metaKey: false
    }));
  }

  async function press(key, code, modifiers) {
    dispatch('keydown', key, code, modifiers);
    await sleep(80);
    dispatch('keyup', key, code, modifiers);
    await sleep(80);
  }

  function click(selector) {
    var node = find(selector);
    if (!node || node.disabled) return false;
    node.click();
    return true;
  }

  async function advanceUntil(test, limit) {
    for (var index = 0; index < (limit || 30); index++) {
      if (test()) return true;
      var next = find('.game-overlay .dialog-next');
      if (!next) return false;
      if (next.disabled) {
        await sleep(140);
        continue;
      }
      next.click();
      await sleep(STEP_DELAY);
    }
    return test();
  }

  async function waitFor(test, limit) {
    for (var index = 0; index < (limit || 60); index++) {
      if (test()) return true;
      await sleep(100);
    }
    return test();
  }

  async function run() {
    await sleep(250);
    snap('boot');

    document.getElementById('surname').value = '测试';
    var standard = find('input[name="difficulty"][value="standard"]');
    if (standard) standard.checked = true;
    click('#name-form button[type="submit"]');
    await sleep(400);
    snap('story-start');

    await advanceUntil(function () { return overlayTitle() === '阿砚的引路课'; }, 20);
    snap('tutorial-intro');

    await advanceUntil(function () { return mode() === 'village'; }, 20);
    snap('tutorial-move');

    await press('ArrowRight', 'ArrowRight');
    await sleep(400);
    snap('tutorial-moved');

    await advanceUntil(function () { return mode() === 'village'; }, 10);
    snap('tutorial-talk-ready');

    await press('e', 'KeyE');
    await waitFor(function () { return Boolean(find('.game-overlay .answer-choice')); }, 80);
    snap('tutorial-question');

    click('.game-overlay .answer-choice');
    await sleep(400);
    snap('tutorial-result');

    click('.game-overlay .dialog-next');
    await sleep(500);
    snap('tutorial-done');

    click('#difficulty-toggle');
    await sleep(250);
    click('#difficulty-toggle');
    await sleep(250);
    click('#difficulty-toggle');
    await sleep(400);
    snap('mode-3d');

    await press('ArrowUp', 'ArrowUp');
    await sleep(400);
    snap('village-3d');

    click('#difficulty-toggle');
    await sleep(400);
    snap('mode-standard');

    await press('F1', 'F1');
    await sleep(300);
    snap('help-open');
    await press('Escape', 'Escape');
    await sleep(300);
    snap('help-closed');

    dispatch('keydown', 'F2', 'F2', { ctrlKey: true, shiftKey: true });
    await sleep(700);
    dispatch('keyup', 'F2', 'F2', { ctrlKey: true, shiftKey: true });
    snap('aftermath');

    await advanceUntil(function () {
      return Boolean(find('.game-overlay .challenge-choice'));
    }, 20);
    snap('selection');

    click('.game-overlay .challenge-choice');
    await sleep(500);
    snap('challenge-story');

    await advanceUntil(function () { return mode() === 'battle'; }, 10);
    snap('battle-start');

    await press('q', 'KeyQ');
    await waitFor(function () { return Boolean(find('.game-overlay .answer-choice')); }, 80);
    snap('battle-question');

    click('.game-overlay .answer-choice');
    await sleep(600);
    snap('battle-answered');

    if (overlayTitle() === '雾再次吞没了道路') {
      click('.game-overlay .overlay-back');
      await sleep(600);
      snap('defeat-review');
    } else {
      click('.game-overlay .overlay-back');
      await sleep(500);
      snap('battle-resumed');
      click('#leave-battle-action');
      await sleep(500);
      snap('battle-review');
    }

    await advanceUntil(function () { return mode() === 'village'; }, 10);
    await sleep(400);
    snap('back-in-village');

    dispatch('keydown', 'F5', 'F5', { ctrlKey: true, shiftKey: true });
    await sleep(800);
    dispatch('keyup', 'F5', 'F5', { ctrlKey: true, shiftKey: true });
    snap('ending');

    await advanceUntil(function () {
      return Boolean(find('.epilogue-actions button'));
    }, 10);
    snap('ending-actions');

    click('.epilogue-actions .primary-button');
    await sleep(600);
    snap('village-dawn');

    await press('e', 'KeyE');
    await sleep(700);
    snap('mentor-again');
  }

  function report(payload) {
    var json = JSON.stringify(payload);
    var request = new XMLHttpRequest();
    request.open('POST', '/__smoke', false);
    request.setRequestHeader('Content-Type', 'application/json');
    request.send(json);
  }

  run().then(function () {
    report({ trace: trace, errors: errors });
  }, function (error) {
    errors.push('driver: ' + ((error && error.stack) || String(error)));
    report({ trace: trace, errors: errors });
  });
})();
