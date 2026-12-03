(function (global) {
  'use strict';

  function createDialogue(options) {
    var element = options.element;
    var button = options.button;
    var openOverlay = options.openOverlay;

    function dialogueEntries(lines, title) {
      var names = ['阿砚', '伊芙', '奥伦', '米拉', '时序之主', '岁月之主', '归途之主'];
      var currentSpeaker = names.filter(function (name) {
        return title && title.indexOf(name) >= 0;
      })[0] || '';
      var entries = [];

      function findSpeaker(text) {
        return names.filter(function (name) {
          return text.indexOf(name) >= 0;
        }).sort(function (first, second) {
          return second.length - first.length;
        })[0] || '';
      }

      lines.forEach(function (line) {
        var match = line.match(/^(.*?)[「『“"]([\s\S]*?)[」』”"](.*)$/);
        if (!match) {
          entries.push({ speaker: '', text: line });
          return;
        }
        var narration = match[1].trim();
        var speaker = findSpeaker(narration) || currentSpeaker;
        if (narration) entries.push({ speaker: '', text: narration });
        entries.push({ speaker: speaker, text: match[2] });
        currentSpeaker = speaker;
        if (match[3].trim()) entries.push({ speaker: '', text: match[3].trim() });
      });
      return entries;
    }

    function createPanel(speaker, text) {
      var panel = element('div', 'dialogue-panel dialogue-enter');
      if (speaker) panel.appendChild(element('h3', 'dialogue-speaker', speaker));
      panel.appendChild(element('p', 'dialogue-line', text));
      return panel;
    }

    function transitionPanel(panel, speaker, text, onComplete) {
      panel.classList.remove('dialogue-enter');
      panel.classList.add('dialogue-exit');
      setTimeout(function () {
        var children = [];
        if (speaker) children.push(element('h3', 'dialogue-speaker', speaker));
        children.push(element('p', 'dialogue-line', text));
        panel.replaceChildren.apply(panel, children);
        panel.classList.remove('dialogue-exit');
        void panel.offsetWidth;
        panel.classList.add('dialogue-enter');
        setTimeout(onComplete, 260);
      }, 190);
    }

    function show(title, lines, onComplete, eyebrow, leaveLabel, quickAction) {
      var card = openOverlay('dialogue', title, eyebrow || '雾中的声音');
      var entries = dialogueEntries(lines, title);
      var lineIndex = 0;
      var transitioning = false;
      var firstEntry = entries[0] || { speaker: '', text: '' };
      var panel = createPanel(firstEntry.speaker, firstEntry.text);
      var actions = element('div', 'dialogue-actions');
      var nextButton = button('继续 · Enter', 'primary-button dialog-next', advance);
      var leaveButton = button(leaveLabel || '暂时离开', 'quiet-button dialogue-leave',
        options.onLeave);
      panel.setAttribute('aria-live', 'polite');
      card.appendChild(panel);
      actions.appendChild(nextButton);
      if (quickAction) {
        actions.appendChild(button(quickAction.label, 'quiet-button dialogue-quick-action',
          quickAction.action));
      }
      actions.appendChild(leaveButton);
      card.appendChild(actions);
      nextButton.focus();

      function advance() {
        if (transitioning) return;
        lineIndex++;
        if (lineIndex >= entries.length) {
          if (onComplete) onComplete();
          return;
        }
        transitioning = true;
        nextButton.disabled = true;
        transitionPanel(panel, entries[lineIndex].speaker, entries[lineIndex].text, function () {
          transitioning = false;
          nextButton.disabled = false;
          nextButton.focus();
        });
      }
    }

    return {
      show: show,
      createPanel: createPanel,
      transitionPanel: transitionPanel
    };
  }

  global.FogboundDialogue = { create: createDialogue };
})(window);
