(function (global) {
  'use strict';

/* 雾村冒险 · 渲染循环与长按移动

      负责画布尺寸、每帧状态快照、动画循环的启动/暂停/恢复，以及按住
      方向键时的连续移动；移动与战斗推进通过 app.battle 调用。 */

  function createLoop(app) {
    var state = app.store.state;
    var config = app.config;
    var dom = app.dom;

    var draw = global.FogboundRenderer.create(function () {
      return {
        ctx: dom.context,
        TILE: config.TILE,
        COLS: config.COLS,
        ROWS: config.ROWS,
        BASE_FOG_RADIUS: config.BASE_FOG_RADIUS,
        FOG_RADIUS_PER_BOSS: config.FOG_RADIUS_PER_BOSS,
        DIRECTIONS: config.directions,
        VILLAGE_NPCS: config.npcs,
        scene: state.scene,
        player: state.player,
        enemies: state.enemies,
        traps: state.traps,
        portals: state.portals,
        walls: state.walls,
        buildings: state.buildings,
        usedBuildingEffects: state.usedBuildingEffects,
        villageBlessingClaimed: state.villageBlessingClaimed,
        runner: state.runner,
        save: state.save,
        swordEffects: state.swordEffects,
        mode: state.mode,
        viewportWidth: state.viewportWidth,
        viewportHeight: state.viewportHeight,
        pixelRatio: state.pixelRatio,
        tileScale: state.tileScale,
        difficulty: state.save.difficulty,
        is3DMode: app.store.is3DMode(),
        cameraYaw: state.cameraYaw,
        cameraPitch: state.cameraPitch,
        closestInteractionTarget: app.village.closestInteractionTarget,
        hasClearedFog: app.store.hasClearedFog
      };
    });

    function resizeCanvas() {
      var viewport = window.visualViewport;
      state.viewportWidth = viewport ? viewport.width : window.innerWidth;
      state.viewportHeight = viewport ? viewport.height : window.innerHeight;
      state.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      state.tileScale = Math.min(state.viewportWidth, state.viewportHeight) * 0.085 / config.TILE;
      dom.canvas.width = Math.round(state.viewportWidth * state.pixelRatio);
      dom.canvas.height = Math.round(state.viewportHeight * state.pixelRatio);
    }

    function shouldRunAnimation() {
      return !dom.adventure.hidden && document.visibilityState !== 'hidden';
    }

    function startAnimationLoop() {
      if (state.animationFrameId === null && shouldRunAnimation()) {
        state.animationFrameId = window.requestAnimationFrame(tick);
      }
    }

    function stopAnimationLoop() {
      if (state.animationFrameId === null) return;
      window.cancelAnimationFrame(state.animationFrameId);
      state.animationFrameId = null;
    }

    function pauseAnimationForHiddenPage() {
      if (document.visibilityState === 'hidden') {
        if (state.visibilityPausedAt === null) state.visibilityPausedAt = performance.now();
        stopAnimationLoop();
        return;
      }
      if (state.visibilityPausedAt !== null) {
        var pausedFor = performance.now() - state.visibilityPausedAt;
        state.lastBattleUpdate += pausedFor;
        if (state.runner) state.runner.nextStep += pausedFor;
        state.enemies.forEach(function (enemy) {
          enemy.nextMove += pausedFor;
          if (enemy.nextAttack !== undefined) enemy.nextAttack += pausedFor;
          if (enemy.attackEffect) enemy.attackEffect.started += pausedFor;
          if (enemy.hitEffect) enemy.hitEffect.started += pausedFor;
        });
        state.swordEffects.forEach(function (effect) { effect.started += pausedFor; });
        if (state.battlePauseAt !== null) state.battlePauseAt += pausedFor;
        state.visibilityPausedAt = null;
      }
      startAnimationLoop();
    }

    function tick(timestamp) {
      state.animationFrameId = null;
      if (!shouldRunAnimation()) return;
      app.battle.updateRunner(timestamp);
      if (timestamp - state.lastBattleUpdate >= 50) {
        state.lastBattleUpdate = timestamp;
        app.battle.updateBattle(timestamp);
      }
      app.loop.draw();
      startAnimationLoop();
    }

    function stopHeldMovement() {
      state.heldMovement = null;
      if (state.movementRepeatTimer !== null) {
        window.clearInterval(state.movementRepeatTimer);
        state.movementRepeatTimer = null;
      }
    }

    function startHeldMovement(heldKey, direction) {
      if (state.heldMovement === heldKey) return;
      stopHeldMovement();
      state.heldMovement = heldKey;
      app.battle.movePlayer(direction);
      state.movementRepeatTimer = window.setInterval(function () {
        if (state.heldMovement !== heldKey || (state.mode !== 'village' && state.mode !== 'battle')) {
          stopHeldMovement();
          return;
        }
        app.battle.movePlayer(direction);
      }, 120);
    }

    return {
      draw: draw,
      resizeCanvas: resizeCanvas,
      shouldRunAnimation: shouldRunAnimation,
      startAnimationLoop: startAnimationLoop,
      stopAnimationLoop: stopAnimationLoop,
      pauseAnimationForHiddenPage: pauseAnimationForHiddenPage,
      tick: tick,
      stopHeldMovement: stopHeldMovement,
      startHeldMovement: startHeldMovement
    };
  }

  global.FogboundLoop = { create: createLoop };
})(window);
