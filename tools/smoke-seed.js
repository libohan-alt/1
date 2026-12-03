/* Injected before the game scripts by tools/smoke.js.
   Freezes requestAnimationFrame so the scripted run is deterministic, seeds
   Math.random so question banks and battle spawns are reproducible, and
   records every runtime error for the smoke run to report. */
(function () {
  'use strict';

  window.requestAnimationFrame = function () { return 1; };
  window.cancelAnimationFrame = function () {};

  var seed = 0x2f6e2b1;
  Math.random = function () {
    seed ^= seed << 13;
    seed >>>= 0;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed >>>= 0;
    return seed / 4294967296;
  };

  var errors = window.__smokeErrors = [];

  window.addEventListener('error', function (event) {
    errors.push('error: ' + (event.message || 'unknown') + ' @ ' +
      (event.filename || '') + ':' + (event.lineno || 0));
  });

  window.addEventListener('unhandledrejection', function (event) {
    var reason = event.reason;
    errors.push('rejection: ' + ((reason && reason.message) || String(reason)));
  });

  var originalError = console.error;
  console.error = function () {
    var parts = Array.prototype.map.call(arguments, function (value) {
      return value && value.message ? value.message : String(value);
    });
    errors.push('console.error: ' + parts.join(' '));
    originalError.apply(console, arguments);
  };
})();
