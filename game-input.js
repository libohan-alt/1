(function (global) {
  'use strict';

  function bindGameInput(options) {
    var adventure = options.adventure;
    var touchScrollLastY = null;

    function handleGameTouchMove(event) {
      if (adventure.hidden || !event.cancelable) return;
      if (event.touches.length !== 1) {
        event.preventDefault();
        return;
      }

      var touch = event.touches[0];
      var previousY = touchScrollLastY;
      touchScrollLastY = touch.clientY;
      var deltaY = previousY == null ? 0 : touch.clientY - previousY;
      var target = event.target;
      var scrollPanel = target && target.closest
        ? target.closest('.overlay-card, .help-card, .quick-menu-panel')
        : null;
      var canScroll = scrollPanel && scrollPanel.scrollHeight > scrollPanel.clientHeight &&
        ((deltaY > 0 && scrollPanel.scrollTop > 0) ||
         (deltaY < 0 && scrollPanel.scrollTop + scrollPanel.clientHeight <
           scrollPanel.scrollHeight - 1));

      if (!canScroll) event.preventDefault();
    }

    Array.prototype.forEach.call(document.querySelectorAll('[data-move]'), function (control) {
      if (!global.PointerEvent) {
        control.addEventListener('click', function () {
          options.movePlayer(control.dataset.move);
        });
        return;
      }
      var activePointer = null;
      control.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        activePointer = event.pointerId;
        control.setPointerCapture(event.pointerId);
        options.startHeldMovement('pointer-' + event.pointerId, control.dataset.move);
      });
      function releasePointer(event) {
        if (activePointer !== event.pointerId) return;
        activePointer = null;
        options.stopHeldMovement();
      }
      control.addEventListener('pointerup', releasePointer);
      control.addEventListener('pointercancel', releasePointer);
      control.addEventListener('click', function (event) {
        if (event.detail === 0) options.movePlayer(control.dataset.move);
      });
    });

    document.addEventListener('keydown', options.handleKey, true);
    document.addEventListener('touchstart', function (event) {
      if (!adventure.hidden && event.touches.length === 1) {
        touchScrollLastY = event.touches[0].clientY;
      }
    }, { passive: true });
    document.addEventListener('touchmove', handleGameTouchMove, { passive: false });
    document.addEventListener('touchend', function (event) {
      if (!event.touches.length) touchScrollLastY = null;
    }, { passive: true });
    document.addEventListener('touchcancel', function () {
      touchScrollLastY = null;
    }, { passive: true });
    document.addEventListener('keyup', function (event) {
      var releasedKey = event.code || event.key.toLowerCase();
      if (options.getHeldMovement() === releasedKey) options.stopHeldMovement();
    }, true);
    global.addEventListener('blur', options.stopHeldMovement);
  }

  global.FogboundInput = { bind: bindGameInput };
})(window);
