(function (global) {
  'use strict';

/* 雾村冒险 · 配置与常量（无依赖单元）

      只保存常量、剧情数据引用与 Boss 查询，不读取任何全局状态。
      其它单元通过 app.config 使用这里的值。 */

    function createConfig(content) {
      var config = {
        SAVE_KEY: 'fogbound-english-king-v1',
        TILE: 40,
        COLS: 22,
        ROWS: 15,
        BASE_FOG_RADIUS: 4,
        FOG_RADIUS_PER_BOSS: 0.75,
        bosses: content.BOSSES,
        directions: content.DIRECTIONS,
        npcs: content.VILLAGE_NPCS
      };

      config.getBoss = function (id) {
        return config.bosses.filter(function (boss) { return boss.id === id; })[0];
      };

      return config;
    }

  global.FogboundConfig = { create: createConfig };
})(window);
