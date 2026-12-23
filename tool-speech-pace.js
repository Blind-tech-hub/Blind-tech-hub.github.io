/* Blind Tech Hub: pauses and emphasis for speech.
   Marks a word or phrase to be said slower, faster, higher, lower, spelled
   out, or with a pause around it, then reads the whole text with the marks
   applied. No tags to learn. Everything runs in this page.
   The shared helpers (status, read, write, doc, speech) come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var status = api.status;
  var speech = api.speech;

  var ACTIONS = {
    slower: { label: 'said slower', rate: 0.6 },
    faster: { label: 'said faster', rate: 1.5 },
    higher: { label: 'said higher', pitch: 1.4 },
    lower: { label: 'said lower', pitch: 0.7 },
    spell: { label: 'spelled out', spell: true },
    before: { label: 'given a pause before it', pause: 'before' },
    after: { label: 'given a pause after it', pause: 'after' }
  };

  var PAUSES = { short: 400, medium: 900, long: 1800 };

  var marks = [];
  var queue = [];
  var index = 0;
  var playing = false;
  var listNode = null;
  var statusNode = null;

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function pauseLength() {
    var select = document.getElementById('pace-pause');
    var value = select ? select.value : 'medium';
    return PAUSES[value] || PAUSES.medium;
  }

  function baseRate() {
    var slider = document.getElementById('pace-rate');
    var rate = slider ? Number(slider.value) : 1;
    if (!rate || rate < 0.5 || rate > 2) rate = 1;
    return rate;
  }

  function spellOut(text) {
    var letters = String(text).split('');
    var out = [];
    letters.forEach(function (letter) {
      if (/\s/.test(letter)) return;
      if (/[A-Za-z0-9]/.test(letter)) out.push(letter);
      else if (letter === '.') out.push('dot');
      else if (letter === '-') out.push('dash');
    });
    return out.join(', ');
  }

  function lines(text) {
    var out = [];
    String(text).split(/\n+/).forEach(function (line) {
      var found = line.match(/[^.!?]+[.!?]*/g);
      if (!found) return;
      found.forEach(function (piece) {
        var trimmed = piece.trim();
        if (trimmed) out.push(trimmed);
      });
    });
    return out;
  }

  /* One sentence in, a list of pieces out: plain pieces at the normal speed,
     marked pieces at their own speed, pitch or spelling. */
  function pieces(sentence) {
    var rest = sentence;
    var out = [];
    var guard = 0;
    while (rest && guard < 60) {
      guard++;
      var best = null;
      marks.forEach(function (mark) {
        if (!mark.phrase) return;
        var at = rest.toLowerCase().indexOf(mark.phrase.toLowerCase());
        if (at === -1) return;
        if (!best || at < best.at || (at === best.at && mark.phrase.length > best.phrase.length)) {
          best = { at: at, phrase: rest.slice(at, at + mark.phrase.length), mark: mark };
        }
      });
      if (!best) { out.push({ text: rest }); break; }
      if (best.at > 0) out.push({ text: rest.slice(0, best.at) });
      var action = ACTIONS[best.mark.action] || {};
      out.push({
        text: action.spell ? spellOut(best.phrase) : best.phrase,
        rate: action.rate,
        pitch: action.pitch,
        pause: action.pause
      });
      rest = rest.slice(best.at + best.phrase.length);
    }
    if (!out.length && sentence) out.push({ text: sentence });
    return out;
  }

  function build() {
    var textNode = document.getElementById('pace-text');
    var text = textNode ? textNode.value : '';
    var gap = pauseLength();
    var rate = baseRate();
    var built = [];
    lines(text).forEach(function (sentence) {
      var found = pieces(sentence);
      found.forEach(function (piece, position) {
        var item = {
          text: piece.text,
          rate: rate * (piece.rate || 1),
          pitch: piece.pitch || 1,
          pauseBefore: 0,
          pauseAfter: position === found.length - 1 ? 150 : 0
        };
        if (piece.pause === 'before') item.pauseBefore = gap;
        if (piece.pause === 'after') item.pauseAfter = gap;
        built.push(item);
      });
    });
    return built;
  }

  function stop() {
    playing = false;
    queue = [];
    index = 0;
    if (speech) speech.cancel();
  }

  function speakNext() {
    if (!playing) return;
    if (index >= queue.length) {
      playing = false;
      status('Finished reading.');
      return;
    }
    var item = queue[index];
    index++;
    var start = function () {
      if (!playing) return;
      var utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = 'en-US';
      utterance.rate = Math.min(2, Math.max(0.5, item.rate));
      utterance.pitch = Math.min(2, Math.max(0.1, item.pitch));
      utterance.onend = function () {
        if (!playing) return;
        setTimeout(speakNext, item.pauseAfter || 0);
      };
      utterance.onerror = function () {
        playing = false;
        status('Reading stopped. Your phone would not speak that part.');
      };
      speech.speak(utterance);
    };
    if (item.pauseBefore) setTimeout(start, item.pauseBefore);
    else start();
  }

  function render() {
    if (!listNode) return;
    listNode.textContent = '';
    marks.forEach(function (mark, position) {
      var li = document.createElement('li');
      var action = ACTIONS[mark.action] || { label: mark.action };
      var label = document.createElement('p');
      label.textContent = '"' + mark.phrase + '" will be ' + action.label + '.';
      li.appendChild(label);
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove "' + mark.phrase + '"';
      remove.addEventListener('click', function () {
        marks.splice(position, 1);
        render();
        status('Removed. ' + (marks.length ? plural(marks.length, 'mark') + ' left.' : 'No marks left.'));
      });
      li.appendChild(remove);
      listNode.appendChild(li);
    });
    var empty = document.getElementById('pace-nomarks');
    if (empty) empty.hidden = marks.length > 0;
  }

  function setup() {
    var textNode = document.getElementById('pace-text');
    var phrase = document.getElementById('pace-phrase');
    var actionSelect = document.getElementById('pace-action');
    var addButton = document.getElementById('pace-add');
    var clearButton = document.getElementById('pace-clear');
    var playButton = document.getElementById('pace-play');
    var stopButton = document.getElementById('pace-stop');
    var copyButton = document.getElementById('pace-copy');
    var out = document.getElementById('pace-out');
    listNode = document.getElementById('pace-marks');
    statusNode = document.getElementById('pace-status');

    if (!textNode || !phrase || !addButton) return;

    addButton.addEventListener('click', function () {
      var wanted = phrase.value.trim();
      if (!wanted) {
        status('Type the word or phrase you want to mark first.');
        phrase.focus();
        return;
      }
      if (textNode.value.toLowerCase().indexOf(wanted.toLowerCase()) === -1) {
        status('"' + wanted + '" is not in your text, so a mark would do nothing. Check the spelling, or type the text first.');
        phrase.focus();
        return;
      }
      var existing = marks.filter(function (mark) {
        return mark.phrase.toLowerCase() === wanted.toLowerCase();
      })[0];
      if (existing) {
        existing.action = actionSelect.value;
        render();
        status('Changed. "' + wanted + '" will be ' + (ACTIONS[existing.action] || {}).label + '.');
        return;
      }
      marks.push({ phrase: wanted, action: actionSelect.value });
      render();
      phrase.value = '';
      status('Marked. "' + wanted + '" will be ' + (ACTIONS[actionSelect.value] || {}).label
        + '. ' + plural(marks.length, 'mark') + ' now.');
      phrase.focus();
    });

    if (clearButton) {
      clearButton.addEventListener('click', function () {
        marks = [];
        render();
        status('All marks removed. The text will be read as it is.');
      });
    }

    if (playButton) {
      if (!speech) {
        playButton.disabled = true;
      } else {
        playButton.addEventListener('click', function () {
          if (!textNode.value.trim()) {
            status('There is no text to read. Type or paste some text first.');
            textNode.focus();
            return;
          }
          stop();
          queue = build();
          if (!queue.length) {
            status('There was nothing in the text that could be read.');
            return;
          }
          playing = true;
          index = 0;
          status('Reading. ' + plural(queue.length, 'piece') + ' to speak, ' + plural(marks.length, 'mark') + '.');
          speakNext();
        });
      }
    }

    if (stopButton) {
      stopButton.addEventListener('click', function () {
        stop();
        status('Reading stopped.');
      });
    }

    if (copyButton && out) {
      copyButton.addEventListener('click', function () {
        var text = textNode.value;
        if (!text.trim()) {
          status('There is no text to write out. Type or paste some text first.');
          return;
        }
        var pauseMarks = marks.filter(function (mark) {
          return mark.action === 'before' || mark.action === 'after';
        });
        if (!pauseMarks.length) {
          status('Only pauses can be written into the text. Add a mark with a pause before or after it, then try again.');
          return;
        }
        var result = text;
        pauseMarks.forEach(function (mark) {
          var escaped = mark.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          var pattern = new RegExp(escaped, 'gi');
          result = result.replace(pattern, function (found) {
            return mark.action === 'before' ? '... ' + found : found + ' ...';
          });
        });
        out.value = result;
        status('Written out. Each pause is three dots, which most readers treat as a pause. The text is in the box below.');
        out.focus();
      });
    }

    render();
  }

  api.onReady(setup);
}());
