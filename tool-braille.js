/* Blind Tech Hub: the braille translator tool.
   Loaded only by the pages that use it, so every other page stays light.
   The shared helpers (status, read, write, doc, speech) come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var doc = api.doc;
  var status = api.status;
  var read = api.read;
  var write = api.write;
  var speech = api.speech;

  var BRAILLE_LETTERS = {
    a: '\u2801', b: '\u2803', c: '\u2809', d: '\u2819', e: '\u2811', f: '\u280b', g: '\u281b',
    h: '\u2813', i: '\u280a', j: '\u281a', k: '\u2805', l: '\u2807', m: '\u280d', n: '\u281d',
    o: '\u2815', p: '\u280f', q: '\u281f', r: '\u2817', s: '\u280e', t: '\u281e', u: '\u2825',
    v: '\u2827', w: '\u283a', x: '\u282d', y: '\u283d', z: '\u2839',
  };

  var BRAILLE_DIGITS = {
    1: '\u2801', 2: '\u2803', 3: '\u2809', 4: '\u2819', 5: '\u2811',
    6: '\u280b', 7: '\u281b', 8: '\u2813', 9: '\u280a', 0: '\u281a',
  };

  var BRAILLE_PUNCT = {
    ',': '\u2802', ';': '\u2806', ':': '\u2812', '.': '\u2832', '?': '\u2826', '!': '\u2816',
    '-': '\u2824', "'": '\u2804', '/': '\u280c', '"': '\u2834', '&': '\u282f', '@': '\u2808',
    '(': '\u2836', ')': '\u2836',
  };

  var BRAILLE_NUMBER = '\u283c';

  var BRAILLE_CAPITAL = '\u2820';

  function setupBraille() {
    var text = document.getElementById('braille-text');
    var out = document.getElementById('braille-out');
    var to = document.getElementById('braille-to');
    var from = document.getElementById('braille-from');
    var copy = document.getElementById('braille-copy');
    var brailleStatus = document.getElementById('braille-status');
    if (!text || !out || !to || !from) return;

    function say(line) { brailleStatus.textContent = line; }

    to.addEventListener('click', function () {
      var value = text.value;
      if (!value) { say('There is no text to turn into Braille yet. Nothing was changed.'); return; }
      var result = '';
      var unknown = {};
      var inNumber = false;
      for (var i = 0; i < value.length; i += 1) {
        var ch = value.charAt(i);
        var lower = ch.toLowerCase();
        if (ch === '\n') { inNumber = false; result += '\n'; continue; }
        if (ch === ' ') { inNumber = false; result += ' '; continue; }
        if (/[a-z]/i.test(ch) && BRAILLE_LETTERS[lower]) {
          inNumber = false;
          if (ch !== lower) result += BRAILLE_CAPITAL;
          result += BRAILLE_LETTERS[lower];
          continue;
        }
        if (/[0-9]/.test(ch)) {
          if (!inNumber) { result += BRAILLE_NUMBER; inNumber = true; }
          result += BRAILLE_DIGITS[ch];
          continue;
        }
        if (BRAILLE_PUNCT[ch]) { inNumber = false; result += BRAILLE_PUNCT[ch]; continue; }
        unknown[ch] = (unknown[ch] || 0) + 1;
      }
      out.value = result;
      var missing = Object.keys(unknown);
      if (missing.length) {
        say('Done, but ' + missing.length + ' character' + (missing.length === 1 ? ' has' : 's have') + ' no Grade 1 Braille here and ' + (missing.length === 1 ? 'was' : 'were') + ' left out: ' + missing.map(function (c) { return '"' + c + '"'; }).join(', ') + '. Everything else was turned into Braille.');
      } else {
        say('Done. The Braille is in the Result box. It is Grade 1, uncontracted, with no line breaks added.');
      }
    });

    from.addEventListener('click', function () {
      var value = text.value;
      if (!value) { say('There is no Braille to read back yet. Nothing was changed.'); return; }
      var reverseLetters = {};
      Object.keys(BRAILLE_LETTERS).forEach(function (letter) { reverseLetters[BRAILLE_LETTERS[letter]] = letter; });
      var reverseDigits = {};
      Object.keys(BRAILLE_DIGITS).forEach(function (digit) { reverseDigits[BRAILLE_DIGITS[digit]] = digit; });
      var reversePunct = {};
      Object.keys(BRAILLE_PUNCT).forEach(function (mark) { reversePunct[BRAILLE_PUNCT[mark]] = mark; });
      var result = '';
      var capital = false;
      var digits = false;
      var unknown = 0;
      for (var i = 0; i < value.length; i += 1) {
        var ch = value.charAt(i);
        if (ch === ' ' || ch === '\n') { digits = false; capital = false; result += ch; continue; }
        if (ch === BRAILLE_NUMBER) { digits = true; continue; }
        if (ch === BRAILLE_CAPITAL) { capital = true; continue; }
        if (digits && reverseDigits[ch] !== undefined) { result += reverseDigits[ch]; continue; }
        if (reverseLetters[ch] !== undefined) {
          digits = false;
          result += capital ? reverseLetters[ch].toUpperCase() : reverseLetters[ch];
          capital = false;
          continue;
        }
        if (reversePunct[ch] !== undefined) { digits = false; capital = false; result += reversePunct[ch]; continue; }
        if (ch.charCodeAt(0) >= 0x2800 && ch.charCodeAt(0) <= 0x28ff) { unknown += 1; continue; }
        result += ch;
      }
      out.value = result;
      say(unknown
        ? 'Done, but ' + unknown + ' Braille sign' + (unknown === 1 ? '' : 's') + ' here ' + (unknown === 1 ? 'is' : 'are') + ' not part of Grade 1 English, so ' + (unknown === 1 ? 'it was' : 'they were') + ' left out. The rest is in the Result box.'
        : 'Done. The text is in the Result box.');
    });

    if (copy) {
      copy.addEventListener('click', function () {
        if (!out.value) { say('There is nothing in the Result box to copy yet.'); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(out.value).then(function () {
            say('Copied. The Result box still holds it.');
          }, function () {
            out.select();
            say('The browser would not copy it. The Result box is selected: use your normal copy command.');
          });
        } else {
          out.select();
          say('The Result box is selected: use your normal copy command.');
        }
      });
    }
  }

  api.onReady(setupBraille);
}());
