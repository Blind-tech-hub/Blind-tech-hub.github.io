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
          ? 'Cleaned. ' + words + ' words, ' + result.length + ' characters. The clean text is in the box below.'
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
        counts.textContent = words + ' words, ' + characters + ' characters (' + noSpaces + ' without spaces), '
          + sentences + ' sentences, ' + lines + ' lines. About ' + minutes + ' minute' + (minutes === 1 ? '' : 's') + ' to read aloud.';
      });
    }
  }

  /* ---------- wire it up ---------- */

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
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
}());
