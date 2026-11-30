/* =========================================================
 * quiz-mini.js — quiz flow and state
 * Depends on engine.js, data.js, and quiz-ui.js; exposes window.Quiz.
 * ========================================================= */
(function (global) {
  'use strict';

  function normalizeType(type) {
    if (typeof type === 'number') type = 'c' + type;
    type = type || 'c1';
    return type;
  }

  function loadBanks(type) {
    var ids = type === 'all' ? ['c1', 'c2', 'c3'] : [type];
    if (!global.FogboundData) {
      return Promise.reject(new Error('题库加载器未加载，请先引入 data.js'));
    }
    return global.FogboundData.loadCategories(ids);
  }

  function sampleBalanced(categories, count, random) {
    random = random || Math.random;
    var pools = categories.map(function (category) { return category.slice(); });
    var counts = pools.map(function () { return 0; });
    var selected = [];

    while (selected.length < count) {
      var available = pools.map(function (pool, index) {
        return { pool: pool, index: index };
      }).filter(function (entry) { return entry.pool.length; });
      if (!available.length) break;
      var fewest = Math.min.apply(null, available.map(function (entry) { return counts[entry.index]; }));
      var eligible = available.filter(function (entry) { return counts[entry.index] === fewest; });
      var chosen = eligible[Math.floor(random() * eligible.length)];
      var itemIndex = Math.floor(random() * chosen.pool.length);
      selected.push(chosen.pool.splice(itemIndex, 1)[0]);
      counts[chosen.index]++;
    }

    for (var i = selected.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1));
      var item = selected[i];
      selected[i] = selected[j];
      selected[j] = item;
    }
    return selected;
  }

  function create(host, options) {
    options = options || {};

    if (!global.QuizUI) {
      throw new Error('QuizUI 未加载，请先引入 quiz-ui.js');
    }
    if (!host) {
      throw new Error('Quiz.create 需要一个有效的题目容器');
    }

    var rounds = options.rounds == null ? 10 : Number(options.rounds);
    var type = normalizeType(options.type);
    var timeLimit = options.timeLimit == null
      ? (type === 'all' ? 60 : 0)
      : Number(options.timeLimit);
    var categoryBanks = {};
    var bank = [];
    var running = false;

    if (!Number.isInteger(rounds) || rounds < 1) {
      throw new Error('rounds 必须是大于 0 的整数');
    }
    if (!Number.isInteger(timeLimit) || timeLimit < 0) {
      throw new Error('timeLimit 必须是大于或等于 0 的整数秒');
    }

    function pick(count) {
      if (type === 'all') {
        return sampleBalanced(
          ['c1', 'c2', 'c3'].map(function (id) { return categoryBanks[id]; }),
          count
        );
      }
      var remaining = bank.slice();
      var selected = [];

      for (var i = 0; i < count && remaining.length; i++) {
        selected.push(remaining.splice(
            Math.floor(Math.random() * remaining.length),
            1
        )[0]);
      }

      return selected;
    }

    function ask(item, index, total, run) {
      return new Promise(function (resolve) {
        var view = global.QuizUI.renderQuestion(
          host,
          item,
          index,
          total,
          timeLimit ? Math.max(0, Math.ceil((run.deadline - Date.now()) / 1000)) : null,
          timeLimit
        );
        run.activeView = view;
        var locked = false;
        var right = item.opts[item.idx];
        var pendingResult = null;
        var settled = false;
        var advanceTimer = null;
        var transitionTimer = null;

        function settle(result) {
          if (settled) return;
          settled = true;
          if (advanceTimer != null) clearTimeout(advanceTimer);
          if (transitionTimer != null) clearTimeout(transitionTimer);
          run.activeResolve = null;
          run.activeView = null;
          resolve(result);
        }

        run.activeResolve = function () {
          settle(pendingResult || {
            ok: false,
            picked: '未作答',
            answer: right,
            why: item.why || ''
          });
        };

        view.options.addEventListener('click', function (event) {
          var button = event.target.closest('.quiz-option');
          if (!button || locked) return;

          locked = true;
          var picked = button.dataset.value;
          var correct = picked === right;
          pendingResult = {
            ok: correct,
            picked: picked,
            answer: right,
            why: item.why || ''
          };

          Array.prototype.forEach.call(view.options.children, function (option) {
            option.disabled = true;

            if (option.dataset.value === right) {
              option.classList.add('quiz-right');
            } else if (option === button) {
              option.classList.add('quiz-wrong');
            }
          });

          var blank = view.sentence.querySelector('.quiz-blank');
          if (blank) {
            blank.textContent = right;
            blank.className = 'quiz-blank quiz-filled';
          }

          view.root.appendChild(
            global.QuizUI.createAnswerFeedback(picked, right, correct)
          );

          advanceTimer = setTimeout(function () {
            if (settled) return;
            view.root.classList.add('quiz-leaving');
            transitionTimer = setTimeout(function () {
              settle(pendingResult);
            }, 180);
          }, 500);
        });
      });
    }

    function runRound(items) {
      var log = [];
      var correct = 0;
      var index = 0;
      var run = {
        timedOut: false,
        deadline: timeLimit ? Date.now() + timeLimit * 1000 : 0,
        interval: null,
        activeResolve: null,
        activeView: null
      };

      function updateTimer() {
        if (!run.activeView || !run.activeView.timerText) return;
        var remaining = Math.max(0, Math.ceil((run.deadline - Date.now()) / 1000));
        run.activeView.timerText.textContent = '剩余 ' + remaining + ' 秒';
        run.activeView.timerBar.style.width =
          Math.max(0, Math.min(1, remaining / timeLimit)) * 100 + '%';
        if (remaining <= 10) run.activeView.root.classList.add('quiz-time-warning');
      }

      function finish() {
        if (run.interval) clearInterval(run.interval);
        run.interval = null;
        running = false;
        global.QuizUI.renderSummary(host, correct, items.length, log, run.timedOut, function () {
          start().catch(function (error) { console.error('重新开始练习失败：', error); });
        });
        return Promise.resolve({
          correct: correct,
          total: items.length,
          timedOut: run.timedOut,
          log: log
        });
      }

      if (timeLimit) {
        run.interval = setInterval(function () {
          updateTimer();
          if (Date.now() >= run.deadline) {
            run.timedOut = true;
            clearInterval(run.interval);
            run.interval = null;
            if (run.activeResolve) run.activeResolve();
          }
        }, 200);
      }

      function next() {
        if (index >= items.length) {
          return finish();
        }

        if (run.timedOut) {
          while (index < items.length) {
            var skipped = items[index++];
            log.push({
              sent: skipped.sent,
              translation: skipped.translation || '',
              picked: '未作答',
              answer: skipped.opts[skipped.idx],
              why: skipped.why || '',
              ok: false
            });
          }
          return finish();
        }

        var item = items[index];
        return ask(item, index, items.length, run).then(function (result) {
          if (result.ok) correct++;

          log.push({
            sent: item.sent,
            translation: item.translation || '',
            picked: result.picked,
            answer: result.answer,
            why: result.why,
            ok: result.ok
          });

          index++;
          updateTimer();
          return next();
        });
      }

      return next();
    }

    function start() {
      if (running) {
        return Promise.reject(new Error('上一轮还没结束'));
      }

      running = true;
      global.QuizUI.renderLoading(host);
      return loadBanks(type).then(function (loaded) {
        categoryBanks = loaded;
        bank = type === 'all'
          ? loaded.c1.concat(loaded.c2, loaded.c3)
          : loaded[type];
        if (rounds > bank.length) {
          throw new Error(
            '本类别只有 ' + bank.length + ' 道题，rounds 不能超过题库数量'
          );
        }
        if (options.seed != null && global.Engine) {
          bank = global.Engine.seededShuffle(bank, options.seed);
          if (type !== 'all') categoryBanks[type] = bank;
        }
        return runRound(pick(rounds));
      }).catch(function (error) {
        running = false;
        global.QuizUI.renderError(host, error);
        throw error;
      });
    }

    return {
      start: start,
      get bank() {
        return bank;
      },
      get running() {
        return running;
      }
    };
  }

  global.Quiz = {
    create: create,
    loadBanks: loadBanks,
    sampleBalanced: sampleBalanced
  };
})(window);