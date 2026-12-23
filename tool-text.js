/* Blind Tech Hub: the text tools: clean up, count, letter case, find and replace,
   read aloud, and contrast.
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

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function cleanText(input) {
    var text = String(input || '');
    text = text.replace(/\r\n?/g, '\n');
    text = text.replace(/<[^>]+>/g, '');
    text = text.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
    text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
    text = text.replace(/^[ \t]*[*+-][ \t]+/gm, '- ');
    text = text.replace(/[*_`~#>]+/g, '');
    text = text.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"');
    text = text.replace(/[\u2013\u2014]/g, '-');
    text = text.replace(/\u00a0/g, ' ');
    text = text.replace(/[\u200b-\u200d\ufeff]/g, '');
    text = text.replace(/^[ \t]*[•▪◦][ \t]*/gm, '- ');
    text = text.replace(/[ \t]+/g, ' ');
    text = text.replace(/[ \t]*\n[ \t]*/g, '\n');
    text = text.replace(/\n{3,}/g, '\n\n');
    return text.trim();
  }

  function setupTools() {
    var dirty = document.getElementById('dirty');
    var cleanOut = document.getElementById('clean-out');
    var cleanButton = document.getElementById('clean');
    var copyButton = document.getElementById('copy-clean');
    var cleanStatus = document.getElementById('clean-status');
    var counter = document.getElementById('counter');
    var counts = document.getElementById('counts');

    if (dirty && cleanOut && cleanButton) {
      cleanButton.addEventListener('click', function () {
        var result = cleanText(dirty.value);
        cleanOut.value = result;
        var words = result ? result.split(/\s+/).length : 0;
        cleanStatus.textContent = result
          ? 'Cleaned. ' + plural(words, 'word') + ', ' + plural(result.length, 'character') + '. The clean text is in the box below.'
          : 'There was nothing in the box to clean. Paste some text first.';
        cleanOut.focus();
      });
    }

    if (copyButton && cleanOut) {
      copyButton.addEventListener('click', function () {
        if (!cleanOut.value) {
          cleanStatus.textContent = 'There is no clean text to copy yet. Choose Clean the text first.';
          return;
        }
        function fallback() {
          cleanOut.focus();
          cleanOut.select();
          cleanStatus.textContent = 'Selecting the text so you can copy it with your keyboard: press the copy shortcut now.';
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(cleanOut.value).then(function () {
            cleanStatus.textContent = 'Clean text copied to the clipboard.';
          }).catch(fallback);
        } else {
          fallback();
        }
      });
    }

    if (counter && counts) {
      counter.addEventListener('input', function () {
        var text = counter.value;
        if (!text.trim()) { counts.textContent = 'Nothing typed yet.'; return; }
        var words = (text.match(/\S+/g) || []).length;
        var characters = text.length;
        var noSpaces = text.replace(/\s/g, '').length;
        var sentences = (text.match(/[^.!?]+[.!?]+/g) || []).length || (text.trim() ? 1 : 0);
        var lines = text.split(/\n/).length;
        var minutes = Math.max(1, Math.round(words / 200));
        counts.textContent = plural(words, 'word') + ', ' + plural(characters, 'character') + ' (' + noSpaces + ' without spaces), '
          + plural(sentences, 'sentence') + ', ' + plural(lines, 'line') + '. About ' + plural(minutes, 'minute') + ' to read aloud.';
      });
    }
  }

  function sentenceCase(text) {
    var lowered = text.toLowerCase();
    return lowered.replace(/(^\s*[a-z])|([.!?]\s+[a-z])/g, function (m) { return m.toUpperCase(); });
  }

  function titleCase(text) {
    var small = ['a', 'an', 'the', 'of', 'in', 'on', 'and', 'or', 'to', 'for', 'at', 'by', 'with', 'from'];
    return text.toLowerCase().replace(/[^\s]+/g, function (word, offset, whole) {
      if (offset !== 0 && small.indexOf(word) !== -1) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    });
  }

  function parseColour(value) {
    var text = String(value || '').trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(text)) text = text.split('').map(function (c) { return c + c; }).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(text)) return null;
    return {
      r: parseInt(text.slice(0, 2), 16),
      g: parseInt(text.slice(2, 4), 16),
      b: parseInt(text.slice(4, 6), 16),
    };
  }

  function luminance(colour) {
    var parts = [colour.r, colour.g, colour.b].map(function (v) {
      var c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
  }

  function contrastRatio(a, b) {
    var la = luminance(a);
    var lb = luminance(b);
    var light = Math.max(la, lb);
    var dark = Math.min(la, lb);
    return (light + 0.05) / (dark + 0.05);
  }

  function setupMoreTools() {
    var caseText = document.getElementById('case-text');
    var caseStatus = document.getElementById('case-status');
    if (caseText) {
      [['case-upper', function (t) { return t.toUpperCase(); }, 'Changed to all capitals'],
       ['case-lower', function (t) { return t.toLowerCase(); }, 'Changed to all lowercase'],
       ['case-title', titleCase, 'Changed to title case'],
       ['case-sentence', sentenceCase, 'Changed to sentence case']].forEach(function (entry) {
        var button = document.getElementById(entry[0]);
        if (!button) return;
        button.addEventListener('click', function () {
          caseText.value = entry[1](caseText.value);
          caseStatus.textContent = entry[2] + '. ' + caseText.value.length + ' characters in the box.';
          caseText.focus();
        });
      });
    }

    var findText = document.getElementById('find-text');
    var findWhat = document.getElementById('find-what');
    var replaceWith = document.getElementById('replace-with');
    var replaceButton = document.getElementById('replace-all');
    var replaceStatus = document.getElementById('replace-status');
    if (replaceButton && findText && findWhat) {
      replaceButton.addEventListener('click', function () {
        var needle = findWhat.value;
        if (!needle) {
          replaceStatus.textContent = 'Type what to find first. Nothing was changed.';
          findWhat.focus();
          return;
        }
        var before = findText.value;
        var parts = before.split(needle);
        var count = parts.length - 1;
        if (count === 0) {
          replaceStatus.textContent = 'That word or phrase is not in the text. Nothing was changed.';
          return;
        }
        findText.value = parts.join(replaceWith ? replaceWith.value : '');
        replaceStatus.textContent = 'Replaced ' + count + (count === 1 ? ' match' : ' matches') + '.';
        findText.focus();
      });
    }

    var speakText = document.getElementById('speak-text');
    var speakRate = document.getElementById('speak-rate');
    var speakStatus = document.getElementById('speak-status');
    if (speakText && speakRate && speakStatus && speech) {
      function play() {
        if (!speakText.value.trim()) {
          speakStatus.textContent = 'There is no text to read. Paste some text first.';
          speakText.focus();
          return;
        }
        speech.cancel();
        var utterance = new SpeechSynthesisUtterance(speakText.value);
        utterance.lang = 'en-US';
        utterance.rate = Number(speakRate.value) || 1;
        utterance.onend = function () { speakStatus.textContent = 'Finished reading the text.'; };
        utterance.onerror = function () { speakStatus.textContent = 'Reading stopped.'; };
        speech.speak(utterance);
        speakStatus.textContent = 'Reading your text at speed ' + utterance.rate + '.';
      }
      document.getElementById('speak-play').addEventListener('click', play);
      document.getElementById('speak-pause').addEventListener('click', function () {
        if (speech.paused) { speech.resume(); speakStatus.textContent = 'Reading again.'; }
        else if (speech.speaking) { speech.pause(); speakStatus.textContent = 'Paused. Choose Pause or continue to carry on.'; }
        else { speakStatus.textContent = 'Nothing is being read at the moment.'; }
      });
      document.getElementById('speak-stop').addEventListener('click', function () {
        speech.cancel();
        speakStatus.textContent = 'Reading stopped.';
      });
      speakRate.addEventListener('input', function () {
        speakStatus.textContent = 'Speed set to ' + speakRate.value + '. Choose Read it to hear the text.';
      });
    }

    var one = document.getElementById('colour-one');
    var two = document.getElementById('colour-two');
    var onePick = document.getElementById('colour-one-pick');
    var twoPick = document.getElementById('colour-two-pick');
    var result = document.getElementById('contrast-result');
    var check = document.getElementById('contrast-check');
    if (one && two && result && check) {
      if (onePick) onePick.addEventListener('input', function () { one.value = onePick.value; });
      if (twoPick) twoPick.addEventListener('input', function () { two.value = twoPick.value; });
      check.addEventListener('click', function () {
        var a = parseColour(one.value);
        var b = parseColour(two.value);
        if (!a || !b) {
          result.textContent = 'One of the colour codes is not readable. Use six characters, like #14181f, or three, like #fff.';
          return;
        }
        var ratio = contrastRatio(a, b);
        var rounded = Math.round(ratio * 100) / 100;
        var verdict;
        if (ratio >= 7) verdict = 'That passes the strictest rule (7 to 1 or more) for any size of text.';
        else if (ratio >= 4.5) verdict = 'That passes for normal text (4.5 to 1 or more), but not the strictest rule.';
        else if (ratio >= 3) verdict = 'That only passes for large text such as headings. Body text needs 4.5 to 1.';
        else verdict = 'That is too low. Body text needs at least 4.5 to 1, and controls need at least 3 to 1.';
        result.textContent = 'Contrast ratio ' + rounded + ' to 1. ' + verdict;
      });
    }
  }

  api.onReady(setupTools);
  api.onReady(setupMoreTools);
}());
