/* Extras for the Blind Tech Hub site: reading options, page search, and the text
   tools. Everything here is optional: with JavaScript off, every page, guide and
   download still works. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var statuses = [];

  function status(text) {
    statuses.forEach(function (node) { node.textContent = text; });
  }

  function read(key, fallback) {
    try { return window.localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) {}
  }

  /* ---------- reading options ---------- */

  var sizes = ['normal', 'large', 'xlarge'];

  function applyTextSize(size) {
    doc.classList.remove('text-large', 'text-xlarge');
    if (size === 'large') doc.classList.add('text-large');
    if (size === 'xlarge') doc.classList.add('text-xlarge');
    write('bth-text', size === 'normal' ? '' : size);
  }

  function currentTextSize() {
    if (doc.classList.contains('text-xlarge')) return 'xlarge';
    if (doc.classList.contains('text-large')) return 'large';
    return 'normal';
  }

  function applyTheme(dark) {
    doc.classList.toggle('dark', dark);
    var button = document.querySelector('[data-theme="toggle"]');
    if (button) {
      button.setAttribute('aria-pressed', dark ? 'true' : 'false');
      button.textContent = dark ? 'Light mode' : 'Dark mode';
    }
    write('bth-dark', dark ? '1' : '0');
  }

  /* ---------- read the page aloud ---------- */

  var speech = window.speechSynthesis || null;
  var utterance = null;

  function speakPage() {
    if (!speech) {
      status('This browser cannot read a page aloud. Your screen reader can read it as usual.');
      return;
    }
    speech.cancel();
    var main = document.getElementById('main');
    var text = (main ? main.textContent : document.body.textContent) || '';
    text = text.replace(/\s+/g, ' ').trim();
    if (!text) { status('There is no text on this page to read.'); return; }
    if (text.length > 24000) text = text.slice(0, 24000);
    utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 1;
    utterance.onend = function () { status('Finished reading the page.'); };
    utterance.onerror = function () { status('Reading stopped.'); };
    speech.speak(utterance);
    status('Reading the page aloud. Use Pause reading or Stop reading to control it.');
  }

  /* ---------- search ---------- */

  function setupSearch() {
    var input = document.getElementById('q');
    var results = document.getElementById('results');
    var count = document.getElementById('count');
    if (!input || !results || !count) return;
    var entries = window.BTH_SEARCH || [];
    var timer = null;

    function run() {
      var query = input.value.trim().toLowerCase();
      results.textContent = '';
      if (!query) {
        count.textContent = 'Nothing searched yet';
        status('Type a word to search this site.');
        return;
      }
      var words = query.split(/\s+/).filter(Boolean);
      var hits = entries.map(function (entry) {
        var haystack = (entry.title + ' ' + entry.text).toLowerCase();
        var score = 0;
        words.forEach(function (word) {
          if (entry.title.toLowerCase().indexOf(word) !== -1) score += 5;
          if (haystack.indexOf(word) !== -1) score += 2;
        });
        return { entry: entry, score: score };
      }).filter(function (hit) { return hit.score > 0; })
        .sort(function (a, b) { return b.score - a.score; });

      if (hits.length === 0) {
        count.textContent = 'No results';
        var none = document.createElement('li');
        none.className = 'item';
        none.textContent = 'Nothing on this site matches "' + input.value.trim() + '". Try a shorter word, or open the apps list.';
        results.appendChild(none);
        status('No results for ' + input.value.trim() + '.');
        return;
      }

      hits.forEach(function (hit) {
        var li = document.createElement('li');
        li.className = 'item';
        var heading = document.createElement('h3');
        var link = document.createElement('a');
        link.href = hit.entry.url;
        link.textContent = hit.entry.title;
        heading.appendChild(link);
        li.appendChild(heading);
        var p = document.createElement('p');
        p.className = 'meta';
        p.textContent = hit.entry.text.slice(0, 120);
        li.appendChild(p);
        results.appendChild(li);
      });
      count.textContent = hits.length + (hits.length === 1 ? ' result' : ' results');
      status(hits.length + (hits.length === 1 ? ' result' : ' results') + ' for ' + input.value.trim() + '. First is ' + hits[0].entry.title + '.');
    }

    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(run, 150);
    });
    if (input.value) run();
  }

  /* ---------- text tools ---------- */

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


  /* ---------- case, find and replace, speak my text, contrast ---------- */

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

  /* ---------- wire it up ---------- */


  // ---------- 8. lock and unlock text ----------

  function bytesToBase64(bytes) {
    var binary = '';
    for (var i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  }

  function base64ToBytes(text) {
    var binary = atob(text);
    var out = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  }

  function lockKey(passphrase, salt) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          { name: 'PBKDF2', salt: salt, iterations: 250000, hash: 'SHA-256' },
          base,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        );
      });
  }

  function setupLock() {
    var text = document.getElementById('lock-text');
    var pass = document.getElementById('lock-pass');
    var out = document.getElementById('lock-out');
    var lockStatus = document.getElementById('lock-status');
    var encrypt = document.getElementById('lock-encrypt');
    var decrypt = document.getElementById('lock-decrypt');
    var copy = document.getElementById('lock-copy');
    if (!text || !pass || !out || !encrypt || !decrypt) return;

    function say(line) { lockStatus.textContent = line; }

    if (!(window.crypto && window.crypto.subtle)) {
      encrypt.disabled = true;
      decrypt.disabled = true;
      say('This browser cannot lock text, because it is missing the secure part of the browser this needs. Nothing you typed has been sent anywhere.');
      return;
    }

    encrypt.addEventListener('click', function () {
      var words = text.value;
      var phrase = pass.value;
      if (!words) { say('There is no text to lock yet. Nothing happened.'); return; }
      if (phrase.length < 8) { say('Use a passphrase of at least 8 characters. Nothing was locked.'); return; }
      say('Locking the text...');
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var iv = crypto.getRandomValues(new Uint8Array(12));
      lockKey(phrase, salt)
        .then(function (key) {
          return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(words));
        })
        .then(function (locked) {
          var all = new Uint8Array(16 + 12 + locked.byteLength);
          all.set(salt, 0);
          all.set(iv, 16);
          all.set(new Uint8Array(locked), 28);
          out.value = 'BTH1:' + bytesToBase64(all);
          say('Locked. The result is in the Result box: copy it and keep it with the passphrase. Without the passphrase it cannot be read again.');
        })
        .catch(function () {
          say('The text could not be locked. Nothing was changed.');
        });
    });

    decrypt.addEventListener('click', function () {
      var locked = text.value.trim();
      var phrase = pass.value;
      if (!locked) { say('Paste the locked text into the first box, then unlock it. Nothing happened.'); return; }
      if (locked.indexOf('BTH1:') !== 0) {
        say('That does not look like text locked on this page: it should start with BTH1:. Nothing was unlocked.');
        return;
      }
      if (!phrase) { say('Type the passphrase you used. Nothing was unlocked.'); return; }
      var all;
      try {
        all = base64ToBytes(locked.slice(5));
      } catch (err) {
        say('That locked text has been damaged: part of it is missing or changed. Nothing was unlocked.');
        return;
      }
      if (all.length < 29) { say('That locked text is too short to be complete. Nothing was unlocked.'); return; }
      var salt = all.slice(0, 16);
      var iv = all.slice(16, 28);
      var body = all.slice(28);
      say('Unlocking...');
      lockKey(phrase, salt)
        .then(function (key) {
          return crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, body);
        })
        .then(function (plain) {
          out.value = new TextDecoder().decode(plain);
          say('Unlocked. Your text is in the Result box.');
        })
        .catch(function () {
          say('That passphrase does not unlock this text, or the locked text has been changed. Nothing was unlocked.');
        });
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

  // ---------- 9. a short tune ----------

  var NOTE_NAMES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'];
  var SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    pentatonic: [0, 2, 4, 7, 9],
  };
  var KEY_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var SOUND_WORDS = { soft: 'soft and round', pluck: 'plucked and short', bell: 'a bell with a ring' };

  function seededRandom(seed) {
    var a = seed >>> 0;
    return function () {
      a += 0x6d2b79f5;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function setupMusic() {
    var keyPick = document.getElementById('music-key');
    var scalePick = document.getElementById('music-scale');
    var soundPick = document.getElementById('music-sound');
    var tempoPick = document.getElementById('music-tempo');
    var barsPick = document.getElementById('music-bars');
    var play = document.getElementById('music-play');
    var stop = document.getElementById('music-stop');
    var musicStatus = document.getElementById('music-status');
    if (!keyPick || !play) return;

    var context = null;

    function say(line) { musicStatus.textContent = line; }

    function stopTune(quiet) {
      if (context) {
        try { context.close(); } catch (err) {}
        context = null;
      }
      if (!quiet) say('Stopped.');
    }

    play.addEventListener('click', function () {
      var Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) {
        say('This browser cannot play sound from a page. Nothing was made.');
        return;
      }
      stopTune(true);
      var key = keyPick.value;
      var scale = scalePick.value;
      var sound = soundPick.value;
      var tempo = Number(tempoPick.value) || 100;
      var bars = Number(barsPick.value) || 8;
      var degrees = SCALES[scale];
      var root = KEY_OFFSETS[key];
      var beat = 60 / tempo;
      var settings = key + scale + sound + tempo + bars;
      var seed = 0;
      for (var c = 0; c < settings.length; c += 1) seed = (seed * 31 + settings.charCodeAt(c)) >>> 0;
      var random = seededRandom(seed);
      var count = bars * 4;
      var notes = [];
      var used = {};
      for (var i = 0; i < count; i += 1) {
        var degree = degrees[Math.floor(random() * degrees.length)];
        var octave = random() < 0.12 ? 12 : 0;
        var semitone = (root + degree + octave) % 12;
        used[semitone] = true;
        notes.push({ at: i * beat, midi: 48 + root + degree + octave });
      }
      var seconds = Math.round(count * beat);
      context = new Audio();
      var master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      var now = context.currentTime + 0.1;
      notes.forEach(function (note) {
        var freq = 440 * Math.pow(2, (note.midi - 69) / 12);
        var osc = context.createOscillator();
        var gain = context.createGain();
        osc.frequency.value = freq;
        if (sound === 'soft') {
          osc.type = 'sine';
          gain.gain.setValueAtTime(0.0001, now + note.at);
          gain.gain.exponentialRampToValueAtTime(0.9, now + note.at + 0.06);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + note.at + beat * 1.6);
        } else if (sound === 'pluck') {
          osc.type = 'triangle';
          gain.gain.setValueAtTime(0.9, now + note.at);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + note.at + beat * 0.55);
        } else {
          osc.type = 'sine';
          gain.gain.setValueAtTime(0.0001, now + note.at);
          gain.gain.exponentialRampToValueAtTime(0.8, now + note.at + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + note.at + beat * 2.4);
          var ring = context.createOscillator();
          var ringGain = context.createGain();
          ring.frequency.value = freq * 2.01;
          ringGain.gain.value = 0.25;
          ring.connect(ringGain);
          ringGain.connect(gain);
          ring.start(now + note.at);
          ring.stop(now + note.at + beat * 2.4);
        }
        osc.connect(gain);
        gain.connect(master);
        osc.start(now + note.at);
        osc.stop(now + note.at + beat * 2.6);
      });
      var names = Object.keys(used).map(function (s) { return NOTE_NAMES[s]; }).sort();
      var scaleWords = scale === 'major' ? 'major' : scale === 'minor' ? 'minor' : 'pentatonic';
      say('Playing a tune of ' + count + ' notes over ' + bars + ' bars, about ' + seconds + ' seconds, in ' + key + ' ' + scaleWords + ' at ' + tempo + ' beats a minute, with a ' + SOUND_WORDS[sound] + ' sound. The notes it uses are ' + names.join(', ') + '.');
      setTimeout(function () {
        if (context) {
          stopTune(true);
          say('The tune has finished. About ' + seconds + ' seconds, in ' + key + ' ' + scaleWords + ', with a ' + SOUND_WORDS[sound] + ' sound. Play it again, or change a setting for a different one.');
        }
      }, (seconds + 1) * 1000);
    });

    if (stop) stop.addEventListener('click', function () { stopTune(false); });
  }

  // ---------- 10. text to an audio file ----------

  var TTS_SERVER = 'https://filesaathi-bot.vercel.app';
  var TTS_VOICES = [
    { id: 'en-IN-PrabhatNeural', label: 'English, India, male: Prabhat' },
    { id: 'en-IN-NeerjaNeural', label: 'English, India, female: Neerja' },
    { id: 'en-GB-RyanNeural', label: 'English, Britain, male: Ryan' },
    { id: 'en-GB-SoniaNeural', label: 'English, Britain, female: Sonia' },
    { id: 'en-US-AndrewNeural', label: 'English, America, male: Andrew' },
    { id: 'en-US-AriaNeural', label: 'English, America, female: Aria' },
    { id: 'en-US-GuyNeural', label: 'English, America, male: Guy' },
    { id: 'en-US-JennyNeural', label: 'English, America, female: Jenny' },
    { id: 'hi-IN-MadhurNeural', label: 'Hindi, male: Madhur' },
    { id: 'hi-IN-SwaraNeural', label: 'Hindi, female: Swara' }
  ];

  function setupTts() {
    var text = document.getElementById('tts-text');
    var pick = document.getElementById('tts-voice');
    var keyBox = document.getElementById('tts-key');
    var make = document.getElementById('tts-make');
    var clear = document.getElementById('tts-clear');
    var ttsStatus = document.getElementById('tts-status');
    var result = document.getElementById('tts-result');
    if (!text || !pick || !make) return;

    function say(line) { ttsStatus.textContent = line; }

    var savedKey = '';
    try { savedKey = window.localStorage.getItem('bth-tts-key') || ''; } catch (err) { savedKey = ''; }
    if (keyBox && savedKey) keyBox.value = savedKey;

    function keyHeaders() {
      var key = keyBox ? keyBox.value.trim() : '';
      if (key) {
        try { window.localStorage.setItem('bth-tts-key', key); } catch (err) {}
        return { 'x-api-key': key };
      }
      return {};
    }

    function fill(list) {
      pick.innerHTML = '';
      list.forEach(function (voice) {
        var option = document.createElement('option');
        option.value = voice.id;
        option.textContent = voice.label;
        pick.appendChild(option);
      });
      if (list.some(function (v) { return v.id === 'en-IN-PrabhatNeural'; })) pick.value = 'en-IN-PrabhatNeural';
    }

    fill(TTS_VOICES);

    // Ask the voice server what it offers. If it does not answer, the list above
    // still works, and making a file will say plainly that the server is not there.
    fetch(TTS_SERVER + '/api/voices', { method: 'GET', headers: keyHeaders() })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        if (!data) return;
        var ids = [];
        if (Array.isArray(data)) ids = data;
        else if (Array.isArray(data.voices)) ids = data.voices;
        else if (data.voices && typeof data.voices === 'object') ids = Object.keys(data.voices);
        ids = ids.map(function (entry) { return typeof entry === 'string' ? entry : entry.id || entry.name || ''; })
          .filter(function (id) { return /Neural$/.test(id); });
        if (!ids.length) return;
        fill(ids.map(function (id) {
          var known = TTS_VOICES.filter(function (v) { return v.id === id; })[0];
          return { id: id, label: known ? known.label : id };
        }));
      })
      .catch(function () {
        say('The voice server did not answer, so the voice list is the one built into this page. Making a file will say whether it is reachable.');
      });

    make.addEventListener('click', function () {
      var words = text.value.trim();
      if (!words) { say('There is no text to speak yet. Nothing was sent.'); return; }
      if (words.length > 5000) { say('That is ' + words.length + ' characters. Shorten it to 5,000 or fewer and try again. Nothing was sent.'); return; }
      result.innerHTML = '';
      say('Sending the text to the voice server to be spoken...');
      make.disabled = true;
      fetch(TTS_SERVER + '/api/tts', {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, keyHeaders()),
        body: JSON.stringify({ text: words, voice: pick.value })
      })
        .then(function (response) {
          var type = response.headers.get('content-type') || '';
          if (!response.ok) {
            if (response.status === 401) {
              var keyError = new Error('needs-key');
              keyError.needsKey = true;
              throw keyError;
            }
            return response.text().then(function (body) {
              var detail = '';
              try { detail = (JSON.parse(body).error || JSON.parse(body).message || ''); } catch (err) { detail = ''; }
              throw new Error('The voice server answered ' + response.status + (detail ? ': ' + detail : '') + '.');
            });
          }
          if (type.indexOf('audio/') === 0) return response.blob();
          return response.text().then(function (body) {
            var data = null;
            try { data = JSON.parse(body); } catch (err) { data = null; }
            if (data && data.audio) {
              var binary = atob(data.audio);
              var bytes = new Uint8Array(binary.length);
              for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
              return new Blob([bytes], { type: data.mime || 'audio/wav' });
            }
            if (data && (data.url || data.audio_url)) {
              return fetch(data.url || data.audio_url).then(function (r) {
                if (!r.ok) throw new Error('The voice server gave a file address that does not answer.');
                return r.blob();
              });
            }
            throw new Error('The voice server answered, but not with an audio file.');
          });
        })
        .then(function (blob) {
          var url = URL.createObjectURL(blob);
          var audio = document.createElement('audio');
          audio.controls = true;
          audio.src = url;
          audio.setAttribute('aria-label', 'The audio file you made');
          var line = document.createElement('p');
          line.className = 'meta';
          line.textContent = 'Your audio is ready: ' + Math.round(blob.size / 1024) + ' KB. Play it below, or save it to your phone.';
          var link = document.createElement('a');
          link.href = url;
          link.download = 'speech.wav';
          link.className = 'button';
          link.textContent = 'Save the audio file';
          var actions = document.createElement('p');
          actions.className = 'actions';
          actions.appendChild(link);
          result.appendChild(line);
          result.appendChild(audio);
          result.appendChild(actions);
          say('The audio file is ready. Play it above, or choose Save the audio file.');
        })
        .catch(function (err) {
          if (err && err.needsKey) {
            say('No file was made. The voice server wants his FileSaathi key: paste it in the FileSaathi key box above and choose Make the audio file again. Nothing else was sent anywhere.');
            return;
          }
          if (err && /answered/.test(err.message)) {
            say('No file was made. ' + err.message + ' Nothing was saved.');
            return;
          }
          say('No file was made. The voice server could not be reached from this page, so the text was not spoken. It may be down, or the browser may have blocked the request. Nothing was lost: your text is still in the box.');
        })
        .then(function () { make.disabled = false; });
    });

    if (clear) {
      clear.addEventListener('click', function () {
        text.value = '';
        result.innerHTML = '';
        say('Cleared.');
      });
    }
  }


  // ---------- 11. make a password ----------

  function randomIntBelow(max) {
    // Unbiased: throw away the tail of the range instead of using modulo.
    var limit = Math.floor(4294967296 / max) * max;
    var buffer = new Uint32Array(1);
    var value;
    do {
      crypto.getRandomValues(buffer);
      value = buffer[0];
    } while (value >= limit);
    return value % max;
  }

  function setupPassword() {
    var out = document.getElementById('pass-out');
    var make = document.getElementById('pass-make');
    var again = document.getElementById('pass-again');
    var copy = document.getElementById('pass-copy');
    var lengthBox = document.getElementById('pass-length');
    var lengthRange = document.getElementById('pass-length-range');
    var strength = document.getElementById('pass-strength');
    var upper = document.getElementById('pass-upper');
    var digits = document.getElementById('pass-digits');
    var symbols = document.getElementById('pass-symbols');
    if (!out || !make) return;

    var LOWER = 'abcdefghijkmnopqrstuvwxyz';
    var UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    var DIGITS = '23456789';
    var SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/';
    var last = '';

    function say(line) { strength.textContent = line; }

    function clampLength() {
      var value = parseInt(lengthBox.value, 10);
      if (!value || value < 8) value = 8;
      if (value > 64) value = 64;
      lengthBox.value = value;
      lengthRange.value = value;
      return value;
    }

    if (lengthRange) {
      lengthRange.addEventListener('input', function () { lengthBox.value = lengthRange.value; });
    }
    if (lengthBox) {
      lengthBox.addEventListener('input', function () {
        var value = parseInt(lengthBox.value, 10);
        if (value >= 8 && value <= 64) lengthRange.value = value;
      });
    }

    function build() {
      var length = clampLength();
      var groups = [{ set: LOWER, on: true }];
      if (upper.checked) groups.push({ set: UPPER, on: true });
      if (digits.checked) groups.push({ set: DIGITS, on: true });
      if (symbols.checked) groups.push({ set: SYMBOLS, on: true });
      var alphabet = groups.map(function (group) { return group.set; }).join('');
      var chars = [];
      // One from each chosen group first, so every kind really is in there.
      groups.forEach(function (group) { chars.push(group.set.charAt(randomIntBelow(group.set.length))); });
      while (chars.length < length) chars.push(alphabet.charAt(randomIntBelow(alphabet.length)));
      for (var i = chars.length - 1; i > 0; i -= 1) {
        var j = randomIntBelow(i + 1);
        var swap = chars[i];
        chars[i] = chars[j];
        chars[j] = swap;
      }
      return { password: chars.join(''), alphabet: alphabet.length, length: length };
    }

    function describe(result) {
      var bits = Math.round(result.length * Math.log(result.alphabet) / Math.LN2);
      var words;
      if (bits < 50) words = 'weak';
      else if (bits < 70) words = 'fair';
      else if (bits < 95) words = 'strong';
      else words = 'very strong';
      return 'About ' + bits + ' bits of randomness, so this one is ' + words + '. It is ' + result.length + ' characters long, chosen from ' + result.alphabet + ' possible characters.';
    }

    function makeOne(forceDifferent) {
      var result = build();
      var tries = 0;
      while (forceDifferent && result.password === last && tries < 20) {
        result = build();
        tries += 1;
      }
      last = result.password;
      out.value = result.password;
      say(describe(result) + ' It is in the box above; copy it somewhere safe. Nothing was saved or sent.');
    }

    make.addEventListener('click', function () { makeOne(false); });
    if (again) again.addEventListener('click', function () { makeOne(true); });

    if (copy) {
      copy.addEventListener('click', function () {
        if (!out.value) { say('There is no password yet. Choose Make a password first.'); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(out.value).then(function () {
            say('Copied. The box still shows it. Nothing was saved or sent.');
          }, function () {
            out.select();
            say('The browser would not copy it. The box is selected: use your normal copy command.');
          });
        } else {
          out.select();
          say('The box is selected: use your normal copy command.');
        }
      });
    }
  }

  // ---------- 12. a QR code ----------

  function setupQr() {
    var text = document.getElementById('qr-text');
    var make = document.getElementById('qr-make');
    var clear = document.getElementById('qr-clear');
    var canvas = document.getElementById('qr-canvas');
    var download = document.getElementById('qr-download');
    var qrStatus = document.getElementById('qr-status');
    var contents = document.getElementById('qr-contents');
    if (!text || !make || !canvas) return;

    function say(line) { qrStatus.textContent = line; }

    function hideCode() {
      canvas.hidden = true;
      if (download) download.hidden = true;
      if (contents) contents.textContent = '';
    }

    make.addEventListener('click', function () {
      var value = text.value.trim();
      if (!value) { say('There is no text to put in a code yet. Nothing was made.'); hideCode(); return; }
      if (!window.BTHQR) { say('The QR code maker did not load, so no code was made. Reload the page and try again.'); return; }
      var result = window.BTHQR.encode(value);
      if (!result.ok) { say(result.message); hideCode(); return; }
      var total = result.size + 8;
      var pixel = Math.max(4, Math.min(14, Math.floor(720 / total)));
      window.BTHQR.draw(canvas, result, pixel);
      canvas.hidden = false;
      canvas.setAttribute('aria-label', 'QR code holding: ' + (value.length > 120 ? value.slice(0, 120) + ' and more' : value));
      if (contents) contents.textContent = 'The code holds: ' + value;
      if (download) {
        try {
          download.href = canvas.toDataURL('image/png');
          download.download = 'qr-code.png';
          download.hidden = false;
        } catch (err) {
          download.hidden = true;
        }
      }
      say('The QR code is ready: ' + result.bytes + ' bytes, ' + result.size + ' squares across. It holds the text written above it. Nothing was sent anywhere.');
    });

    if (clear) {
      clear.addEventListener('click', function () {
        text.value = '';
        hideCode();
        say('Cleared.');
      });
    }
  }


  // ---------- 13. shorten a link ----------

  // is.gd and v.gd answer cross-origin requests from a web page; TinyURL and
  // cleanuri do not, so they are not used here. His bot is the last resort.
  var SHORT_SERVICES = [
    { name: 'is.gd', endpoint: 'https://is.gd/create.php' },
    { name: 'v.gd', endpoint: 'https://v.gd/create.php' },
  ];
  var SHORT_BOT = 'https://filesaathi-bot.vercel.app/api/short';

  function setupShorten() {
    var input = document.getElementById('short-url');
    var make = document.getElementById('short-make');
    var copy = document.getElementById('short-copy');
    var out = document.getElementById('short-out');
    var shortStatus = document.getElementById('short-status');
    var history = document.getElementById('short-history');
    if (!input || !make || !out) return;

    var made = [];
    var storageOk = true;
    var STORE_KEY = 'bth-short-history';
    var MAX_KEPT = 20;
    var listStatus = document.getElementById('short-list-status');
    var clearButton = document.getElementById('short-clear');
    var confirmBox = document.getElementById('short-clear-confirm');

    function say(line) { shortStatus.textContent = line; }

    function sayList(line) { if (listStatus) listStatus.textContent = line; }

    function loadSaved() {
      try {
        var raw = window.localStorage.getItem(STORE_KEY);
        if (!raw) return;
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          made = parsed.filter(function (entry) { return entry && entry.short; }).slice(0, MAX_KEPT);
        }
      } catch (err) {
        storageOk = false;
        made = [];
      }
    }

    function saveSaved() {
      if (!storageOk) return;
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(made));
      } catch (err) {
        storageOk = false;
        sayList('This browser will not let the page save the list, so it will only last while this page is open.');
      }
    }

    function keyHeader() {
      var key = '';
      try { key = window.localStorage.getItem('bth-tts-key') || ''; } catch (err) { key = ''; }
      return key ? { 'x-api-key': key } : {};
    }

    function renderHistory() {
      if (!history) return;
      history.innerHTML = '';
      if (!made.length) {
        var empty = document.createElement('li');
        empty.className = 'empty';
        empty.textContent = 'Nothing yet.';
        history.appendChild(empty);
        return;
      }
      made.forEach(function (entry) {
        var li = document.createElement('li');
        li.className = 'saved';
        var text = document.createElement('p');
        text.textContent = entry.short + ' from ' + entry.long + ', made by ' + entry.provider;
        var actions = document.createElement('p');
        actions.className = 'actions';
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'secondary';
        button.textContent = 'Copy ' + entry.short;
        button.addEventListener('click', function () {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(entry.short).then(function () {
              say('Copied ' + entry.short + '.');
            }, function () {
              say('The browser would not copy it. The short link is in the box above.');
            });
          } else {
            say('This browser cannot copy for you. The short link is in the box above.');
          }
        });
        actions.appendChild(button);
        li.appendChild(text);
        li.appendChild(actions);
        history.appendChild(li);
      });
    }

    function direct(service, url) {
      return fetch(service.endpoint + '?format=json&url=' + encodeURIComponent(url), { cache: 'no-store' })
        .then(function (response) {
          return response.text().then(function (body) {
            var data = null;
            try { data = JSON.parse(body); } catch (err) { data = null; }
            if (data && data.shorturl) return { short: data.shorturl, provider: service.name };
            if (data && data.errormessage) throw new Error(service.name + ' said: ' + data.errormessage);
            if (/^https?:\/\/\S+$/.test(body.trim())) return { short: body.trim(), provider: service.name };
            throw new Error(service.name + ' did not answer with a short link.');
          });
        });
    }

    function viaBot(url) {
      var headers = Object.assign({ 'Content-Type': 'application/json' }, keyHeader());
      return fetch(SHORT_BOT, { method: 'POST', headers: headers, body: JSON.stringify({ url: url }) })
        .then(function (response) {
          if (response.status === 404 || response.status === 405) {
            return fetch(SHORT_BOT + '?url=' + encodeURIComponent(url), { headers: keyHeader() });
          }
          return response;
        })
        .then(function (response) {
          if (response.status === 401) {
            var keyError = new Error('his bot wants his key');
            keyError.needsKey = true;
            throw keyError;
          }
          if (!response.ok) throw new Error('his bot answered ' + response.status);
          return response.text().then(function (body) {
            var data = null;
            try { data = JSON.parse(body); } catch (err) { data = null; }
            var short = data && (data.short || data.shortUrl || data.short_url || data.url || data.link);
            if (!short && /^https?:\/\/\S+$/.test(body.trim())) short = body.trim();
            if (!short) throw new Error('his bot answered, but not with a short link');
            return { short: short, provider: "Mezab's FileSaathi bot" };
          });
        });
    }

    make.addEventListener('click', function () {
      var value = input.value.trim();
      if (!value) { say('Paste a link to shorten first. Nothing was sent.'); return; }
      if (!/^https?:\/\//i.test(value)) {
        value = 'https://' + value;
        input.value = value;
      }
      if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(value)) {
        say('That does not look like a link. It should look like https://example.com/page. Nothing was sent.');
        return;
      }
      out.value = '';
      say('Making the short link...');
      make.disabled = true;
      var reasons = [];
      var chain = Promise.reject(new Error('start'));
      SHORT_SERVICES.forEach(function (service) {
        chain = chain.catch(function () { return direct(service, value); });
      });
      chain
        .catch(function (err) {
          reasons.push(err && err.message ? err.message : 'a shortener failed');
          return viaBot(value);
        })
        .then(function (result) {
          out.value = result.short;
          made.unshift({ short: result.short, long: value, provider: result.provider });
          made = made.slice(0, MAX_KEPT);
          saveSaved();
          renderHistory();
          sayList(storageOk
            ? 'Added to the list. ' + made.length + (made.length === 1 ? ' link' : ' links') + ' kept, saved in this browser only.'
            : 'Added to the list for this page only, because this browser will not let the page save it.');
          say('Done. ' + result.short + ' was made by ' + result.provider + '. It is in the box above, and in the list below for as long as this page is open.');
        })
        .catch(function (err) {
          if (err && err.needsKey) {
            say('No short link was made. is.gd and v.gd could not be reached from this page, and Mezab\'s bot wants his key. Paste it in the FileSaathi key box in the text to audio tool above and try again.');
            return;
          }
          reasons.push(err && err.message ? err.message : 'his bot failed');
          say('No short link was made. is.gd, v.gd and Mezab\'s bot all failed (' + reasons.join('; ') + '). Your link is still in the box, and nothing was saved.');
        })
        .then(function () { make.disabled = false; });
    });

    loadSaved();
    renderHistory();
    if (!storageOk) {
      sayList('This browser will not let the page save the list, so it will only last while this page is open.');
    } else if (made.length) {
      sayList('Loaded ' + made.length + ' short ' + (made.length === 1 ? 'link' : 'links') + ' saved in this browser.');
    }

    if (clearButton && confirmBox) {
      clearButton.addEventListener('click', function () {
        if (!made.length) { sayList('There is nothing in the list to clear.'); return; }
        confirmBox.hidden = false;
        sayList('Asking whether to clear the list of ' + made.length + ' ' + (made.length === 1 ? 'link' : 'links') + '.');
        var yes = document.getElementById('short-clear-yes');
        if (yes) yes.focus();
      });
      var yesButton = document.getElementById('short-clear-yes');
      var noButton = document.getElementById('short-clear-no');
      if (yesButton) {
        yesButton.addEventListener('click', function () {
          made = [];
          try { window.localStorage.removeItem(STORE_KEY); } catch (err) {}
          renderHistory();
          confirmBox.hidden = true;
          sayList('The list is cleared. The short links themselves still work. Nothing was sent anywhere.');
          clearButton.focus();
        });
      }
      if (noButton) {
        noButton.addEventListener('click', function () {
          confirmBox.hidden = true;
          sayList('The list was not cleared.');
          clearButton.focus();
        });
      }
    }

    if (copy) {
      copy.addEventListener('click', function () {
        if (!out.value) { say('There is no short link yet. Shorten a link first.'); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(out.value).then(function () {
            say('Copied ' + out.value + '.');
          }, function () {
            out.select();
            say('The browser would not copy it. The box is selected: use your normal copy command.');
          });
        } else {
          out.select();
          say('The box is selected: use your normal copy command.');
        }
      });
    }
  }


  // ---------- 14. braille ----------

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

  // ---------- 15. numbers to words ----------

  var ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  function under100(n) {
    if (n < 20) return ONES[n];
    var tens = Math.floor(n / 10);
    var ones = n % 10;
    return TENS[tens] + (ones ? '-' + ONES[ones] : '');
  }

  function under1000(n) {
    var hundreds = Math.floor(n / 100);
    var rest = n % 100;
    if (!hundreds) return under100(rest);
    return ONES[hundreds] + ' hundred' + (rest ? ' and ' + under100(rest) : '');
  }

  function indianWords(n) {
    if (n < 1000) return under1000(n);
    var parts = [];
    var crore = Math.floor(n / 10000000);
    var rest = n % 10000000;
    if (crore) parts.push(indianWords(crore) + ' crore');
    var lakh = Math.floor(rest / 100000);
    rest = rest % 100000;
    if (lakh) parts.push(under100(lakh) + ' lakh');
    var thousand = Math.floor(rest / 1000);
    rest = rest % 1000;
    if (thousand) parts.push(under100(thousand) + ' thousand');
    if (rest) parts.push(under1000(rest));
    return parts.join(' ');
  }

  function internationalWords(n) {
    var names = ['', 'thousand', 'million', 'billion', 'trillion'];
    if (n < 1000) return under1000(n);
    var parts = [];
    var index = 0;
    while (n > 0) {
      var chunk = n % 1000;
      if (chunk) parts.unshift(under1000(chunk) + (names[index] ? ' ' + names[index] : ''));
      n = Math.floor(n / 1000);
      index += 1;
    }
    return parts.join(' ');
  }

  function groupIndian(text) {
    var negative = text.charAt(0) === '-';
    if (negative) text = text.slice(1);
    if (text.length <= 3) return (negative ? '-' : '') + text;
    var last3 = text.slice(-3);
    var rest = text.slice(0, -3);
    var groups = [];
    while (rest.length > 2) {
      groups.unshift(rest.slice(-2));
      rest = rest.slice(0, -2);
    }
    if (rest) groups.unshift(rest);
    return (negative ? '-' : '') + groups.join(',') + ',' + last3;
  }

  function setupNumbers() {
    var input = document.getElementById('num-input');
    var system = document.getElementById('num-system');
    var make = document.getElementById('num-make');
    var out = document.getElementById('num-out');
    var numStatus = document.getElementById('num-status');
    if (!input || !make || !out) return;

    function say(line) { numStatus.textContent = line; }

    make.addEventListener('click', function () {
      var raw = input.value.replace(/[,\s]/g, '');
      if (!raw) { say('Type a number first. Nothing was changed.'); return; }
      if (!/^-?\d+$/.test(raw)) { say('That is not a whole number. Use digits only, with an optional minus sign at the front. Nothing was changed.'); return; }
      var digits = raw.replace('-', '');
      if (digits.length > 15) { say('That number has ' + digits.length + ' digits. This tool stops at 15, so the words would not be reliable. Nothing was changed.'); return; }
      var negative = raw.charAt(0) === '-';
      var value = Number(digits);
      var words = system.value === 'indian' ? indianWords(value) : internationalWords(value);
      var grouped = system.value === 'indian' ? groupIndian(digits) : value.toLocaleString('en-US');
      out.value = (negative ? 'minus ' : '') + words;
      say('Written as ' + (negative ? '-' : '') + grouped + ' in ' + (system.value === 'indian' ? 'Indian' : 'international') + ' grouping, and said out loud as: ' + (negative ? 'minus ' : '') + words + '.');
    });
  }

  // ---------- 16. dates ----------

  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function readDate(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    if (!match) return null;
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var probe = new Date(Date.UTC(year, month - 1, day));
    if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
    return { year: year, month: month, day: day };
  }

  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function dayWord(date) {
    return WEEKDAYS[new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay()];
  }

  function niceDate(date) {
    return date.day + ' ' + MONTHS[date.month - 1] + ' ' + date.year;
  }

  function setupDates() {
    var first = document.getElementById('date-a');
    var second = document.getElementById('date-b');
    var work = document.getElementById('date-work');
    var dateStatus = document.getElementById('date-status');
    if (!first || !second || !work) return;

    function say(line) { dateStatus.textContent = line; }

    work.addEventListener('click', function () {
      var a = readDate(first.value);
      var b = readDate(second.value);
      if (!a || !b) { say('Choose both dates first. ' + (!a && first.value ? 'The first date is not a real date. ' : '') + (!b && second.value ? 'The second date is not a real date. ' : '') + 'Nothing was worked out.'); return; }
      var earlier = a;
      var later = b;
      var swapped = false;
      var aDays = Date.UTC(a.year, a.month - 1, a.day);
      var bDays = Date.UTC(b.year, b.month - 1, b.day);
      if (aDays > bDays) { earlier = b; later = a; swapped = true; }
      var years = later.year - earlier.year;
      var months = later.month - earlier.month;
      var days = later.day - earlier.day;
      if (days < 0) {
        months -= 1;
        var previousMonth = later.month - 1;
        var previousYear = later.year;
        if (previousMonth === 0) { previousMonth = 12; previousYear -= 1; }
        days += daysInMonth(previousYear, previousMonth);
      }
      if (months < 0) { years -= 1; months += 12; }
      var totalDays = Math.round((bDays - aDays) / 86400000);
      var parts = [];
      if (years) parts.push(years + (years === 1 ? ' year' : ' years'));
      if (months) parts.push(months + (months === 1 ? ' month' : ' months'));
      if (days || !parts.length) parts.push(days + (days === 1 ? ' day' : ' days'));
      var line = (swapped ? 'The second date is earlier, so I counted from ' + niceDate(earlier) + ' to ' + niceDate(later) + '. ' : 'From ' + niceDate(earlier) + ' to ' + niceDate(later) + ' is ');
      line += parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
      line += '.';
      line += ' ' + niceDate(earlier) + ' was a ' + dayWord(earlier) + ', and ' + niceDate(later) + ' is a ' + dayWord(later) + '.';
      line += ' That is ' + Math.abs(totalDays) + ' day' + (Math.abs(totalDays) === 1 ? '' : 's') + ' apart.';
      say(line);
    });
  }

  function setup() {
    statuses = Array.prototype.slice.call(document.querySelectorAll('#toolbar-status, .status'));

    Array.prototype.forEach.call(document.querySelectorAll('[data-toolbar]'), function (bar) {
      bar.hidden = false;
    });

    applyTheme(doc.classList.contains('dark'));

    Array.prototype.forEach.call(document.querySelectorAll('[data-text-size]'), function (button) {
      button.addEventListener('click', function () {
        var mode = button.getAttribute('data-text-size');
        var current = currentTextSize();
        var next = mode;
        if (mode === 'up') next = sizes[Math.min(sizes.length - 1, sizes.indexOf(current) + 1)];
        if (mode === 'down') next = sizes[Math.max(0, sizes.indexOf(current) - 1)];
        applyTextSize(next);
        var label = next === 'normal' ? 'normal' : next === 'large' ? 'larger' : 'largest';
        status('Text size now ' + label + '.');
      });
    });

    var themeButton = document.querySelector('[data-theme="toggle"]');
    if (themeButton) {
      themeButton.addEventListener('click', function () {
        var dark = !doc.classList.contains('dark');
        applyTheme(dark);
        status(dark ? 'Dark mode on.' : 'Dark mode off.');
      });
    }

    Array.prototype.forEach.call(document.querySelectorAll('[data-speak]'), function (button) {
      var action = button.getAttribute('data-speak');
      if (!speech && action === 'play') {
        button.disabled = true;
        button.textContent = 'Read aloud is not available in this browser';
        return;
      }
      if (!speech) { button.disabled = true; return; }
      button.addEventListener('click', function () {
        if (action === 'play') speakPage();
        if (action === 'pause') {
          if (speech.speaking && !speech.paused) { speech.pause(); status('Reading paused. Choose Pause again to carry on.'); }
          else if (speech.paused) { speech.resume(); status('Reading again.'); }
          else { status('Nothing is being read at the moment.'); }
        }
        if (action === 'stop') {
          speech.cancel();
          status('Reading stopped.');
        }
      });
    });

    setupSearch();
    setupTools();
    setupMoreTools();
    setupLock();
    setupMusic();
    setupTts();
    setupPassword();
    setupQr();
    setupShorten();
    setupBraille();
    setupNumbers();
    setupDates();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();

  /* ---------- private visitor counter ----------
     Nothing here is visible on the page. Two counts live on a free counter API:
     "views" for every page load, "devices" for a browser that has never been
     counted before. Both are fire and forget: a failure changes nothing. */
  (function () {
    try {
      if (/stats\.html$/i.test(window.location.pathname)) return;

      var NS = 'blind-tech-hub';

      function bump(key) {
        try {
          fetch('https://abacus.jasoncameron.dev/hit/' + NS + '/' + key, {
            mode: 'cors',
            cache: 'no-store',
            credentials: 'omit',
            keepalive: true
          }).catch(function () {});
        } catch (e) {}
      }

      bump('views');

      if (!read('bth-vid', '')) {
        var id = '';
        try {
          var bytes = new Uint8Array(16);
          window.crypto.getRandomValues(bytes);
          id = Array.prototype.map.call(bytes, function (byte) {
            return ('0' + byte.toString(16)).slice(-2);
          }).join('');
        } catch (e) {
          id = String(Date.now()) + '-' + Math.random().toString(16).slice(2);
        }
        write('bth-vid', id);
        if (read('bth-vid', '') === id) bump('devices');
      }
    } catch (e) {}
  }());
}());
