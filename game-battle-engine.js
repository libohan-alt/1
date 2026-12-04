(function (global) {
  'use strict';

  function createBattleEngine(state, options) {
    function findNextStep(enemy) {
      var queue = [{ x: enemy.x, y: enemy.y, first: null }];
      var visited = new Set([options.key(enemy.x, enemy.y)]);
      var goal = options.key(state.player.x, state.player.y);
      while (queue.length) {
        var current = queue.shift();
        if (options.key(current.x, current.y) === goal) return current.first;
        Object.keys(state.DIRECTIONS).forEach(function (direction) {
          var vector = state.DIRECTIONS[direction];
          var nx = current.x + vector.x;
          var ny = current.y + vector.y;
          var nextKey = options.key(nx, ny);
          if (visited.has(nextKey) || options.blocked(nx, ny) || isTrap(nx, ny) ||
              (options.enemyAt(nx, ny) && (nx !== enemy.x || ny !== enemy.y))) return;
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
      return state.traps.some(function (trap) { return trap.x === x && trap.y === y; });
    }

    function moveEnemy(enemy, now) {
      if (now < enemy.nextMove || !enemy.alive || enemy.attackEffect) return;
      enemy.nextMove = now + (enemy.kind === 'boss' ? 320 : 260);
      var distance = Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y);
      var threateningSwing = state.swordEffects.some(function (effect) {
        return effect.team === 'player' && now < effect.started + effect.duration &&
          withinAttackArc(effect, enemy.x, enemy.y, state.TILE * 2);
      });
      if (threateningSwing) {
        var dodge = Object.keys(state.DIRECTIONS).map(function (direction) {
          var vector = state.DIRECTIONS[direction];
          return { x: enemy.x + vector.x, y: enemy.y + vector.y };
        }).filter(function (point) {
          return !options.blocked(point.x, point.y) && !isTrap(point.x, point.y) &&
            !options.enemyAt(point.x, point.y) &&
            Math.abs(point.x - state.player.x) + Math.abs(point.y - state.player.y) > distance;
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
      if (!options.enemyAt(target.x, target.y) &&
          (target.x !== state.player.x || target.y !== state.player.y)) {
        enemy.x = target.x;
        enemy.y = target.y;
      }
    }

    function updateBattle(now) {
      if (state.mode !== 'battle') return;
      if (options.isHardMode()) {
        state.enemies.slice().forEach(function (enemy) {
          if (enemy.alive && enemy.kind === 'boss' && now >= enemy.nextMinionAt) {
            enemy.nextMinionAt = now + 60000;
            if (spawnMinion(enemy)) {
              options.announce(enemy.name + '召来一只小怪！');
              options.saveActiveBattle();
            }
          }
        });
      }
      updateSwordEffects(now);
      state.enemies.forEach(function (enemy) { moveEnemy(enemy, now); });
      if (state.mode !== 'battle') return;
      state.enemies.slice().forEach(function (enemy) {
        if (!enemy.alive || state.mode !== 'battle') return;
        if (enemy.attackEffect) {
          if (now - enemy.attackEffect.started >= enemy.attackEffect.duration) {
            var hit = withinAttackArc(enemy.attackEffect, state.player.x, state.player.y,
              state.TILE * 2);
            enemy.attackEffect = null;
            if (hit) applyEnemyAttack(enemy);
          }
          return;
        }
        var dx = (state.player.x - enemy.x) * state.TILE;
        var dy = (state.player.y - enemy.y) * state.TILE;
        if (Math.sqrt(dx * dx + dy * dy) <= state.TILE * 2.15 && now >= enemy.nextAttack) {
          startEnemyAttack(enemy, now);
        }
      });
      options.updateHud();
    }

    function withinAttackArc(effect, targetX, targetY, maxRadius) {
      var dx = (targetX - effect.x) * state.TILE;
      var dy = (targetY - effect.y) * state.TILE;
      var radius = Math.sqrt(dx * dx + dy * dy);
      if (radius < state.TILE * 0.35 || radius > maxRadius) return false;
      var direction = state.DIRECTIONS[effect.direction];
      var forward = dx * direction.x + dy * direction.y;
      var side = Math.abs(dx * direction.y - dy * direction.x);
      return forward > 0 && side <= forward * 1.15 + state.TILE * 0.25;
    }

    function updateSwordEffects(now) {
      state.swordEffects.forEach(function (effect) {
        var progress = Math.min(1, (now - effect.started) / effect.duration);
        var radius = effect.maxRadius * progress;
        state.enemies.forEach(function (enemy) {
          if (!enemy.alive || effect.hit.has(enemy.id)) return;
          if (withinAttackArc(effect, enemy.x, enemy.y, radius)) {
            effect.hit.add(enemy.id);
            damageEnemy(enemy);
          }
        });
      });
      state.swordEffects = state.swordEffects.filter(function (effect) {
        return now - effect.started < effect.duration;
      });
    }

    function damageEnemy(target) {
      if (state.mode !== 'battle' || !target.alive) return;
      if (options.is3DMode()) knockBackEnemy(target);
      target.hitEffect = { started: performance.now(), duration: 230 };
      target.hp--;
      options.announce('剑弧命中 ' + target.name + '。还需 ' + target.hp + ' 次命中。');
      if (target.hp <= 0) {
        target.alive = false;
        if (target.kind === 'boss') {
          state.save.bossDefeats++;
          options.saveProgress();
          options.updateSightLabel();
          options.announce(target.name + '倒下了，视野穿透迷雾更远了。');
        } else {
          options.announce('小怪被击退，消失在雾中。');
        }
        if (!state.enemies.some(function (enemy) { return enemy.alive && enemy.kind === 'boss'; })) {
          state.enemies.forEach(function (enemy) { enemy.alive = false; });
          options.finishBattle();
        }
      }
      options.updateHud();
    }

    function knockBackEnemy(target) {
      var direction = state.DIRECTIONS[state.player.facing];
      var nx = target.x + direction.x;
      var ny = target.y + direction.y;
      if (options.blocked(nx, ny) || options.enemyAt(nx, ny) ||
          (nx === state.player.x && ny === state.player.y)) return;
      target.x = nx;
      target.y = ny;
    }

    function updateRunner(now) {
      if (!state.runner || now < state.runner.nextStep) return;
      state.runner.nextStep = now + 280;
      if (state.runner.x > state.player.x + 1) state.runner.x--;
    }

    function applyEnemyAttack(enemy) {
      if (state.mode !== 'battle') return;
      var damage;
      if (enemy.kind === 'boss') {
        enemy.attacks++;
        if (!options.isHardMode() && enemy.attacks % 10 === 0) {
          damage = options.isEasyMode() ? 10 : 20;
          spawnMinion(enemy);
          options.announce(enemy.name + '发动大招并召来小怪！知识点 -' + damage + '。');
        } else if (options.isHardMode()) {
          damage = 20;
          options.announce(enemy.name + '击中你！知识点 -20。');
        } else {
          damage = options.isEasyMode() ? 3 : 5;
          options.announce(enemy.name + '发动普通攻击。知识点 -' + damage + '。');
        }
      } else {
        damage = options.isHardMode() ? 10 : 1;
        options.announce('小怪袭来。知识点 -' + damage + '。');
      }
      if (state.buildingBuffs.exposed > 0) {
        damage += state.buildingBuffs.exposed;
        state.buildingBuffs.exposed = 0;
      }
      if (state.buildingBuffs.shield > 0) {
        damage = Math.max(0, damage - state.buildingBuffs.shield);
        state.buildingBuffs.shield = 0;
      }
      state.knowledge -= damage;
      enemy.nextAttack = performance.now() + (enemy.kind === 'boss' ? 2300 : 1500);
      options.updateHud();
      if (state.knowledge <= 0) options.failBattle('敌人的攻击耗尽了你的知识点。');
    }

    function startEnemyAttack(enemy, now) {
      var dx = state.player.x - enemy.x;
      var dy = state.player.y - enemy.y;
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
        maxRadius: state.TILE * 2
      };
      enemy.nextAttack = now + (enemy.kind === 'boss' ? 2700 : 1900);
      options.announce(enemy.name + '蓄力挥出扩展剑弧！');
    }

    function spawnMinion(boss) {
      var candidates = [
        { x: boss.x + 1, y: boss.y },
        { x: boss.x - 1, y: boss.y },
        { x: boss.x, y: boss.y + 1 },
        { x: boss.x, y: boss.y - 1 }
      ];
      var spawn = candidates.filter(function (point) {
        return !options.blocked(point.x, point.y) && !options.enemyAt(point.x, point.y) &&
          (point.x !== state.player.x || point.y !== state.player.y);
      })[0];
      if (!spawn && options.isHardMode()) {
        var openSpots = [];
        for (var y = 1; y < state.ROWS - 1; y++) {
          for (var x = 1; x < state.COLS - 1; x++) {
            if (!options.blocked(x, y) && !options.enemyAt(x, y) && !isTrap(x, y) &&
                (x !== state.player.x || y !== state.player.y)) {
              openSpots.push({ x: x, y: y });
            }
          }
        }
        openSpots.sort(function (a, b) {
          return (Math.abs(a.x - boss.x) + Math.abs(a.y - boss.y)) -
            (Math.abs(b.x - boss.x) + Math.abs(b.y - boss.y));
        });
        spawn = openSpots[0];
      }
      if (!spawn) return false;
      state.enemies.push({
        id: 'minion-' + Math.random().toString(36).slice(2),
        topicId: boss.topicId || boss.id,
        kind: 'minion',
        name: '雾中小怪',
        color: '#9c6d51',
        x: spawn.x,
        y: spawn.y,
        hp: options.isHardMode() ? 20 : 10,
        maxHp: options.isHardMode() ? 20 : 10,
        nextMove: performance.now() + 1000,
        nextAttack: performance.now() + 1600,
        attackEffect: null,
        alive: true
      });
      return true;
    }

    return {
      findNextStep: findNextStep,
      isTrap: isTrap,
      moveEnemy: moveEnemy,
      updateBattle: updateBattle,
      withinAttackArc: withinAttackArc,
      updateSwordEffects: updateSwordEffects,
      damageEnemy: damageEnemy,
      knockBackEnemy: knockBackEnemy,
      updateRunner: updateRunner,
      applyEnemyAttack: applyEnemyAttack,
      startEnemyAttack: startEnemyAttack,
      spawnMinion: spawnMinion
    };
  }

  global.FogboundBattleEngine = { create: createBattleEngine };
})(window);
