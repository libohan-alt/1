(function (global) {
  'use strict';

/* 雾村冒险 · 地图几何（纯计算单元）

      坐标键、阻挡判断、NPC/敌人占位与 3D 相对移动向量。只读取
      app.store.state 中的地图与相机字段，不修改任何状态。 */

  function createGeometry(app) {
    var state = app.store.state;
    var config = app.config;
    var dom = app.dom;

    function key(x, y) {
      return x + ',' + y;
    }

    function blocked(x, y) {
      return x < 1 || y < 1 || x >= config.COLS - 1 || y >= config.ROWS - 1 || state.walls.has(key(x, y));
    }

    function npcAt(x, y) {
      return state.scene === 'village' && config.npcs.some(function (npc) { return npc.x === x && npc.y === y; });
    }

    function enemyAt(x, y) {
      return state.scene === 'arena' && state.enemies.some(function (enemy) {
        return enemy.alive && enemy.x === x && enemy.y === y;
      });
    }

    function touchDirectionTo3D(direction) {
      return {
        up: 'forward',
        down: 'backward',
        left: 'strafeLeft',
        right: 'strafeRight'
      }[direction] || direction;
    }

    function directionFromYaw(yaw) {
      var angle = (yaw % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      return ['right', 'down', 'left', 'up'][
        Math.round(angle / (Math.PI / 2)) % 4
      ];
    }

    function relativeMoveVector(direction) {
      var forward = config.directions[directionFromYaw(state.cameraYaw)];
      if (config.directions[direction]) return config.directions[direction];
      if (direction === 'forward') return forward;
      if (direction === 'backward') return { x: -forward.x, y: -forward.y };
      if (direction === 'strafeLeft') return { x: forward.y, y: -forward.x };
      if (direction === 'strafeRight') return { x: -forward.y, y: forward.x };
      return null;
    }

    return {
      key: key,
      blocked: blocked,
      npcAt: npcAt,
      enemyAt: enemyAt,
      touchDirectionTo3D: touchDirectionTo3D,
      directionFromYaw: directionFromYaw,
      relativeMoveVector: relativeMoveVector
    };
  }

  global.FogboundGeometry = { create: createGeometry };
})(window);
