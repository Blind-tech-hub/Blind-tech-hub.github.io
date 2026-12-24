/* The core of the Blind Tech Hub site: the reading options (font size and dark
   mode), the site search, and the private visitor counter. Every page loads
   this file. The text tools live in their own small files, loaded only by the
   tool pages that use them, so the rest of the site stays light.
   Everything here is optional: with JavaScript off, every page, guide and
   download still works. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var statuses = [];
  var ready = [];
  var started = false;

  /* The tool modules call api.onReady(setupSomething) as they load, before
     this file has run its own setup. Anything registered after the page has
     already started runs straight away. */
  function onReady(fn) {
    if (started) { try { fn(); } catch (e) { if (window.console) window.console.error(e); } }
    else ready.push(fn);
  }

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

  /* ---------- speech ----------
     Used only by the "read my text aloud" tool on its own page. The site no
     longer reads pages aloud. */

  var speech = window.speechSynthesis || null;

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

  function setup() {
    started = true;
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
        // "Normal text size" is the same step as normal, and must say so when it is pressed.
        if (mode === 'reset') next = 'normal';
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

    setupSearch();
    ready.forEach(function (fn) {
      try { fn(); } catch (e) { if (window.console) window.console.error(e); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();

  /* ---------- ads ----------
     The switch for advertising, and the only code on the site that puts an ad
     on a page.

     Ads are off. `enabled: false` is the whole switch: while it is false,
     nothing below runs, no container is added and nothing is fetched, so every
     page reads exactly as it did before ads existed.

     What the ad is: this site's own banner for one of Mezab's apps, or for the
     tools here. It is plain HTML and CSS: no image, no script from another
     company, no request and no tracking, so it cannot slow a page down and it
     cannot follow anyone. Setting mode to 'adsense' with a client and a slot
     puts Google's ads there instead; that path is kept working and left off.

     Where it goes, and why: one region, after the main content and before the
     footer. Never inside a paragraph, never between a heading and its
     paragraph, never above the page's own heading. The label is a real heading,
     so a screen reader can find the ad by heading navigation and skip it the
     same way. Nothing is sticky, floating, pop-up or auto-playing.

     On a wide screen the ad becomes a left-hand column beside the content. The
     wrapper keeps the HTML order: the main content is first and the ad second,
     so a screen reader reads the page and reaches the ad afterwards, even
     though the ad sits on the left. On a narrow screen the wrapper is a plain
     block and the ad follows the content. */
  var ADS = {
    enabled: true,
    mode: 'house',
    client: '',   /* only for mode 'adsense' */
    slot: '',
    /* Pages that never carry an ad: the error page, the visitor counter, the
       redirect and the search results. */
    skip: ['404.html', 'stats.html', 'rules.html', 'search.html']
  };

  /* The house ads. The words follow the house ads already on Blind Tech Hub
     Radio: say what it is, say what it does, say where to go, and no shouting.
     Each one is a single link made of real words, so a screen reader reads what
     it advertises and where it goes, and it costs one tab stop. */
  var HOUSE_ADS = {
    radio: {
      href: 'radio/index.html',
      kicker: 'Blind Tech Hub Radio',
      headline: 'Music, stories and tech talk, on air now',
      line: 'Free and licensed, 6 AM to midnight, India time.',
      cta: 'Listen to Blind Tech Hub Radio'
    },
    bth: {
      href: 'app-blind-tech-hub.html',
      kicker: 'Blind Tech Hub app',
      headline: 'One app that does many jobs',
      line: 'Screen recording, PDFs read aloud, notes, a talking camera and more.',
      cta: 'See the Blind Tech Hub app'
    },
    recorder: {
      href: 'app-ultra-screen-recorder.html',
      kicker: 'Ultra Screen Recorder',
      headline: 'Record the screen without the chatter',
      line: 'Tones and vibration instead of speech, and a floating control button.',
      cta: 'See Ultra Screen Recorder'
    },
    easyphone: {
      href: 'easy-phone/index.html',
      kicker: 'Easy Phone',
      headline: 'A phone app built for a screen reader',
      line: 'Dialling, contacts, recents and the keypad, every control named and spoken.',
      cta: 'See Easy Phone'
    },
    eloquence: {
      href: 'smart-eloquence/index.html',
      kicker: 'Smart Eloquence',
      headline: 'A voice other apps can speak in',
      line: 'Choose it once in Android, then TalkBack speaks in it.',
      cta: 'See Smart Eloquence'
    },
    tools: {
      href: 'tools.html',
      kicker: 'Tools in the browser',
      headline: 'Tools that run in the browser',
      line: 'Clean text, count words, make a password, read a PDF. No install, nothing sent.',
      cta: 'Open the tools page'
    }
  };

  /* Which banner a page shows. An app page points at another app, so the same
     banner is not on every page, and no page advertises itself. */
  function houseAdKey(path) {
    if (path.indexOf('/easy-phone/') === 0) return 'eloquence';
    if (path.indexOf('/smart-eloquence/') === 0) return 'easyphone';
    if (path.indexOf('/app-blind-tech-hub.html') === 0) return 'recorder';
    if (path.indexOf('/app-ultra-screen-recorder.html') === 0) return 'bth';
    if (path.indexOf('/apps.html') === 0) return 'tools';
    if (path.indexOf('/install.html') === 0) return 'tools';
    if (path.indexOf('/tutorials.html') === 0) return 'tools';
    return 'radio';
  }

  function houseAd() {
    var ad = HOUSE_ADS[houseAdKey(window.location.pathname)] || HOUSE_ADS.radio;
    var link = document.createElement('a');
    link.className = 'ad-banner';
    link.href = ad.href;

    var parts = [
      ['ad-sr', 'Advertisement. '],
      ['ad-kicker', ad.kicker],
      ['ad-headline', ad.headline],
      ['ad-line', ad.line],
      ['ad-cta', ad.cta]
    ];
    parts.forEach(function (part) {
      var span = document.createElement('span');
      span.className = part[0];
      span.textContent = part[1];
      link.appendChild(span);
    });
    return link;
  }

  function adsenseUnit() {
    var unit = document.createElement('ins');
    unit.className = 'adsbygoogle';
    unit.style.display = 'block';
    unit.setAttribute('data-ad-client', ADS.client);
    unit.setAttribute('data-ad-slot', ADS.slot);
    unit.setAttribute('data-ad-format', 'auto');
    unit.setAttribute('data-full-width-responsive', 'true');
    return unit;
  }

  function setupAds() {
    if (!ADS.enabled) return;
    var page = window.location.pathname.replace(/\/$/, '/index.html').split('/').pop();
    if (ADS.skip.indexOf(page) !== -1) return;
    var main = document.getElementById('main');
    if (!main || !main.parentNode) return;

    var region = document.createElement('aside');
    region.className = 'ad-region';
    region.setAttribute('aria-labelledby', 'advertisement');

    var label = document.createElement('h2');
    label.className = 'ad-label';
    label.id = 'advertisement';
    label.textContent = 'Advertisement';

    var box = document.createElement('div');
    box.className = 'ad-slot';
    var google = ADS.mode === 'adsense' && ADS.client && ADS.slot;
    if (google) {
      box.appendChild(adsenseUnit());
    } else {
      box.className = 'ad-slot ad-slot-house';
      box.appendChild(houseAd());
    }

    region.appendChild(label);
    region.appendChild(box);

    /* The content first, the ad second, in the document. CSS puts the ad on the
       left on a wide screen without moving either of them. */
    var layout = document.createElement('div');
    layout.className = 'ads-layout';
    main.parentNode.insertBefore(layout, main);
    layout.appendChild(main);
    layout.appendChild(region);

    if (!google) return;

    var script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(ADS.client);
    script.onload = function () {
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    };
    script.onerror = function () {
      /* No ad, no empty column: put the page back exactly as it was. */
      if (region.parentNode) region.parentNode.removeChild(region);
      if (main.parentNode === layout && layout.parentNode) {
        layout.parentNode.insertBefore(main, layout);
        layout.parentNode.removeChild(layout);
      }
    };
    document.head.appendChild(script);
  }

  setupAds();

  /* ---------- private visitor counter ----------
     Nothing here is visible on the page. Two counts live on a free counter API:
     "views" for every page load, "devices" for a browser that has never been
     counted before. Both are fire and forget: a failure changes nothing.
     It runs after the page has loaded, and only when the browser is idle, so
     the count never competes with the page itself for bandwidth or CPU. */
  function countVisit() {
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
  }

  function whenIdle(fn) {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(fn, { timeout: 3000 });
    } else {
      setTimeout(fn, 1200);
    }
  }

  if (document.readyState === 'complete') {
    whenIdle(countVisit);
  } else {
    window.addEventListener('load', function () { whenIdle(countVisit); });
  }
  /* The small API the per-page tool modules use. Set at the very end, so every
     helper they need is defined before any of them can run. */
  window.BTH = {
    doc: doc,
    status: status,
    read: read,
    write: write,
    speech: speech,
    onReady: onReady
  };
}());
