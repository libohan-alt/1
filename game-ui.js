(function (global) {
  'use strict';

/* 雾村冒险 · 基础控件（无业务流程）

      只负责创建按钮/段落、翻译开关与弹窗卡片；openOverlay 会把当前
      模式写入 store.state.mode，业务流程仍由调用方决定。 */

  function createUi(app) {
    var state = app.store.state;
    var config = app.config;
    var dom = app.dom;

    function element(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text != null) node.textContent = text;
      return node;
    }

    function button(label, className, action) {
      var node = element('button', className || 'dialog-button', label);
      node.type = 'button';
      node.addEventListener('click', action);
      return node;
    }

    function appendTranslationControl(host, question) {
      if (!question.translation) return;
      var translation = element('p', 'question-translation', question.translation);
      translation.hidden = true;
      var toggle = button('显示中文翻译', 'quiet-button translation-toggle', function () {
        translation.hidden = !translation.hidden;
        toggle.setAttribute('aria-expanded', String(!translation.hidden));
        toggle.textContent = translation.hidden ? '显示中文翻译' : '隐藏中文翻译';
      });
      toggle.setAttribute('aria-expanded', 'false');
      host.appendChild(toggle);
      host.appendChild(translation);
    }

    function openOverlay(nextMode, title, eyebrow) {
      state.mode = nextMode;
      document.body.dataset.mode = nextMode;
      dom.overlay.textContent = '';
      dom.overlay.hidden = false;
      var card = element('div', 'overlay-card');
      if (eyebrow) card.appendChild(element('p', 'eyebrow', eyebrow));
      if (title) {
        var heading = element('h2', 'overlay-title', title);
        heading.id = 'overlay-heading';
        card.appendChild(heading);
        dom.overlay.setAttribute('aria-labelledby', 'overlay-heading');
      }
      dom.overlay.appendChild(card);
      return card;
    }

    return {
      element: element,
      button: button,
      appendTranslationControl: appendTranslationControl,
      openOverlay: openOverlay
    };
  }

  global.FogboundUi = { create: createUi };
})(window);
