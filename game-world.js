(function (global) {
  'use strict';

  function createWorld(columns, rows) {
    function key(x, y) {
      return x + ',' + y;
    }

    function addBoundaryWalls(walls) {
      for (var x = 0; x < columns; x++) {
        walls.add(key(x, 0));
        walls.add(key(x, rows - 1));
      }
      for (var y = 0; y < rows; y++) {
        walls.add(key(0, y));
        walls.add(key(columns - 1, y));
      }
    }

    function addBuilding(walls, buildings, x, y, width, height, style, effect, name, interaction) {
      buildings.push({
        x: x,
        y: y,
        width: width,
        height: height,
        style: style,
        effect: effect || null,
        name: name || (effect && effect.name) || '',
        interaction: interaction || ''
      });
      for (var row = y; row < y + height; row++) {
        for (var column = x; column < x + width; column++) {
          walls.add(key(column, row));
        }
      }
    }

    function createVillageMap(memorialVisible) {
      var walls = new Set();
      var buildings = [];
      addBoundaryWalls(walls);
      if (memorialVisible) walls.add(key(2, 5));
      addBuilding(walls, buildings, 2, 2, 2, 2, 'village', {
        x: 2, y: 4, name: '守夜祠', icon: '+', kind: 'blessing',
        description: '领取守夜祝福：下一场战斗获得 3 点护盾。'
      }, '守夜祠', 'shrine');
      addBuilding(walls, buildings, 8, 2, 2, 2, 'clocktower', null, '钟楼', 'clocktower');
      addBuilding(walls, buildings, 13, 2, 2, 2, 'hall', null, '祠堂', 'ancestralHall');
      addBuilding(walls, buildings, 18, 2, 2, 2, 'temple', null, '庙宇', 'temple');
      addBuilding(walls, buildings, 5, 9, 3, 2, 'market', null, '集市', 'market');
      addBuilding(walls, buildings, 14, 9, 3, 2, 'school', null, '村学', 'school');
      [
        [4, 3], [4, 4], [4, 5], [4, 6],
        [8, 3], [8, 4], [8, 5], [8, 6],
        [12, 3], [12, 4], [12, 5], [12, 6],
        [17, 3], [17, 4], [17, 5], [17, 6],
        [5, 9], [6, 9], [7, 9], [8, 9],
        [13, 9], [14, 9], [15, 9], [16, 9]
      ].forEach(function (point) { walls.add(key(point[0], point[1])); });
      return { walls: walls, buildings: buildings };
    }

    function createArenaMap() {
      var walls = new Set();
      var buildings = [];
      addBoundaryWalls(walls);
      addBuilding(walls, buildings, 2, 3, 3, 1, 'ruin', {
        x: 5, y: 4, name: '遗忘藏书楼', icon: '+', kind: 'knowledge',
        description: '拾回散落的知识，获得 2 点知识。'
      });
      addBuilding(walls, buildings, 8, 4, 2, 1, 'ruin', {
        x: 7, y: 4, name: '裂纹钟楼', icon: '!', kind: 'exposed',
        description: '钟声惊醒了敌人；下一次受击额外损失 2 点知识。'
      });
      addBuilding(walls, buildings, 12, 1, 3, 1, 'ruin', {
        x: 11, y: 1, name: '守望高台', icon: '◇', kind: 'shield',
        description: '高台护佑你：抵消下一次受击的 3 点伤害。'
      });
      addBuilding(walls, buildings, 17, 6, 3, 1, 'ruin', {
        x: 16, y: 6, name: '余烬祭坛', icon: '+', kind: 'knowledge',
        description: '余烬照亮心智，获得 2 点知识。'
      });
      addBuilding(walls, buildings, 8, 11, 3, 1, 'ruin', {
        x: 7, y: 11, name: '蚀雾庭院', icon: '!', kind: 'exposed',
        description: '蚀雾缠身；下一次受击额外损失 2 点知识。'
      });
      [
        [6, 2], [6, 3], [6, 4], [6, 5], [6, 6],
        [6, 9], [6, 10], [6, 11], [6, 12],
        [10, 1], [10, 2], [10, 3], [10, 4],
        [10, 7], [10, 8], [10, 9], [10, 10],
        [14, 4], [14, 5], [14, 6], [14, 7],
        [14, 10], [14, 11], [14, 12], [14, 13],
        [3, 8], [4, 8], [5, 8],
        [17, 6], [18, 6], [19, 6],
        [8, 12], [9, 12], [10, 12],
        [2, 3], [3, 3], [4, 3],
        [8, 5], [9, 5],
        [12, 2], [13, 2], [14, 2],
        [17, 9], [18, 9], [19, 9],
        [3, 11], [4, 11]
      ].forEach(function (point) { walls.add(key(point[0], point[1])); });
      return { walls: walls, buildings: buildings };
    }

    return {
      createVillageMap: createVillageMap,
      createArenaMap: createArenaMap
    };
  }

  global.FogboundWorld = { create: createWorld };
})(window);
