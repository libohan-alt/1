/* Loads and caches individual question categories on demand. */
(function (global) {
  'use strict';

  var categories = { c1: true, c2: true, c3: true };
  var factories = global.FogboundQuestionBanks = global.FogboundQuestionBanks || {};
  var banks = {};
  var pending = {};
  var configuredBase = global.FOGBOUND_DATA_BASE;
  var currentScript = typeof document !== 'undefined' ? document.currentScript : null;
  var baseUrl = configuredBase
    ? new URL(configuredBase, document.baseURI).href
    : currentScript && currentScript.src
      ? new URL('.', currentScript.src).href
      : new URL('./', document.baseURI).href;

  function normalizeCategory(id) {
    if (typeof id === 'number') id = 'c' + id;
    if (!categories[id]) throw new Error('未知题库类别：' + id);
    return id;
  }

  function loadCategory(id) {
    try {
      id = normalizeCategory(id);
    } catch (error) {
      return Promise.reject(error);
    }
    if (banks[id]) return Promise.resolve(banks[id]);
    if (pending[id]) return pending[id];

    pending[id] = new Promise(function (resolve, reject) {
      function buildBank() {
        var factory = factories[id];
        if (typeof factory !== 'function') {
          reject(new Error('题库脚本已加载，但未注册类别：' + id));
          return;
        }
        try {
          var bank = factory();
          if (!Array.isArray(bank) || !bank.length) {
            throw new Error('题库类别没有生成题目：' + id);
          }
          banks[id] = bank;
          resolve(bank);
        } catch (error) {
          reject(error);
        }
      }

      if (typeof factories[id] === 'function') {
        buildBank();
        return;
      }
      var script = document.createElement('script');
      script.async = true;
      script.src = new URL('data-' + id + '.js', baseUrl).href;
      script.onload = buildBank;
      script.onerror = function () {
        reject(new Error('无法加载题库 ' + id + '：' + script.src));
      };
      document.head.appendChild(script);
    }).catch(function (error) {
      delete pending[id];
      throw error;
    });
    return pending[id];
  }

  function loadCategories(ids) {
    return Promise.all(ids.map(function (id) {
      return loadCategory(id).then(function (bank) {
        return { id: normalizeCategory(id), bank: bank };
      });
    })).then(function (entries) {
      var result = {};
      entries.forEach(function (entry) { result[entry.id] = entry.bank; });
      return result;
    });
  }

  global.FogboundData = {
    loadCategory: loadCategory,
    loadCategories: loadCategories,
    loadedCategories: function () { return Object.keys(banks); }
  };
})(window);
