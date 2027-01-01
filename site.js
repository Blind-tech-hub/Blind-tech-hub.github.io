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

  function applyTheme(dark, remember) {
    doc.classList.toggle('dark', dark);
    var button = document.querySelector('[data-theme="toggle"]');
    if (button) {
      button.setAttribute('aria-pressed', dark ? 'true' : 'false');
      button.textContent = dark ? 'Light mode' : 'Dark mode';
    }
    if (remember !== false) write('bth-dark', dark ? '1' : '0');
  }

  /* Wider letters and lines. Helpful for low vision and for anyone who finds
     the default spacing tight; off unless the visitor turns it on. */
  function applySpacing(wide, remember) {
    doc.classList.toggle('spacing-wide', wide);
    var button = document.querySelector('[data-spacing="toggle"]');
    if (button) {
      button.setAttribute('aria-pressed', wide ? 'true' : 'false');
      button.textContent = wide ? 'Normal spacing' : 'Wider spacing';
    }
    if (remember !== false) write('bth-spacing', wide ? '1' : '0');
  }

  /* ---------- speech ----------
     Used only by the "read my text aloud" tool on its own page. The site no
     longer reads pages aloud. */

  var speech = window.speechSynthesis || null;

  /* ---------- saved pages ----------
     A short list of pages the visitor wants to come back to. It belongs to the
     Google account signed in on this phone: signing in as someone else shows
     their list, not this one. There is no server, so the list does not travel
     between phones, and the saved page says so. */

  function accountId() {
    var raw = read('bth-account', '');
    if (!raw) return 'guest';
    try {
      var who = JSON.parse(raw);
      return who.sub || who.email || 'guest';
    } catch (e) { return 'guest'; }
  }

  function savedKey() { return 'bth-saved-' + accountId(); }

  function savedList() {
    try {
      var list = JSON.parse(read(savedKey(), '[]'));
      return Object.prototype.toString.call(list) === '[object Array]' ? list : [];
    } catch (e) { return []; }
  }

  function saveList(list) { write(savedKey(), JSON.stringify(list)); }

  function isSaved(path) {
    return savedList().some(function (item) { return item.path === path; });
  }

  function pagePath() {
    var path = window.location.pathname.replace(/index\.html$/, '');
    return path || '/';
  }

  function toggleSaved() {
    var path = pagePath();
    var list = savedList();
    var at = -1;
    for (var i = 0; i < list.length; i++) if (list[i].path === path) at = i;
    if (at > -1) {
      list.splice(at, 1);
      saveList(list);
      status('Removed this page from your saved list.');
      return false;
    }
    list.push({ path: path, title: (document.title || path).replace(/ - Blind Tech Hub$/, '') });
    saveList(list);
    status('Saved this page. It is in your saved list, in the reading options bar.');
    return true;
  }

  /* The saved list page draws itself from what is stored on this phone. */
  function setupSavedPage() {
    var list = document.getElementById('saved-list');
    if (!list) return;
    var empty = document.getElementById('saved-empty');
    var items = savedList();
    list.textContent = '';
    if (!items.length) {
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    items.forEach(function (item) {
      var li = document.createElement('li');
      var link = document.createElement('a');
      link.href = item.path;
      link.textContent = item.title || item.path;
      li.appendChild(link);
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('data-remove', item.path);
      remove.setAttribute('aria-label', 'Remove ' + (item.title || item.path) + ' from your saved list');
      li.appendChild(document.createTextNode(' '));
      li.appendChild(remove);
      list.appendChild(li);
    });
    list.addEventListener('click', function (event) {
      var button = event.target;
      while (button && button !== list && button.tagName !== 'BUTTON') button = button.parentNode;
      if (!button || button.tagName !== 'BUTTON') return;
      var path = button.getAttribute('data-remove');
      if (!path) return;
      var kept = savedList().filter(function (item) { return item.path !== path; });
      saveList(kept);
      var row = button.parentNode;
      if (row && row.parentNode) row.parentNode.removeChild(row);
      status('Removed from your saved list.');
      if (!kept.length && empty) empty.hidden = false;
    });
  }

  /* ---------- the reading options bar ----------
     Font size, dark mode, spacing and reading the page aloud. The bar stays
     hidden in the HTML and is shown here, so a visitor with JavaScript off is
     never shown a button that cannot work. Every choice is remembered in this
     browser, and every change is announced in the bar's status line. */

  function setupReadingOptions() {
    var bar = document.querySelector('[data-toolbar]');
    if (!bar) return;
    var list = bar.querySelector('.toolbar-list');
    if (!list) return;

    /* Where announcements go. Until this runs, status() had nowhere to write,
       so every change on the site was silent. */
    var barStatus = document.getElementById('toolbar-status');
    if (barStatus && statuses.indexOf(barStatus) === -1) statuses.push(barStatus);

    /* Stored choices first; with none, follow the phone's own light or dark
       setting rather than forcing a theme on a first visit. */
    var storedSize = read('bth-text', '');
    if (storedSize) applyTextSize(storedSize);
    var storedDark = read('bth-dark', '');
    if (storedDark === '1') applyTheme(true, false);
    else if (storedDark === '0') applyTheme(false, false);
    else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) applyTheme(true, false);
    if (read('bth-spacing', '') === '1') applySpacing(true, false);

    /* The two extra controls are built here so every page gets them from one
       file, and so they exist only when they work. */
    function addItem(button) {
      var li = document.createElement('li');
      li.appendChild(button);
      list.appendChild(li);
      return button;
    }

    var spacingButton = addItem(Object.assign(document.createElement('button'), {
      type: 'button',
      textContent: doc.classList.contains('spacing-wide') ? 'Normal spacing' : 'Wider spacing'
    }));
    spacingButton.setAttribute('data-spacing', 'toggle');
    spacingButton.setAttribute('aria-pressed', doc.classList.contains('spacing-wide') ? 'true' : 'false');

    var readButton = addItem(Object.assign(document.createElement('button'), {
      type: 'button',
      textContent: 'Read this page aloud'
    }));
    readButton.setAttribute('data-read-page', '');
    readButton.setAttribute('aria-pressed', 'false');

    if (!document.getElementById('saved-list')) {
      var saveButton = addItem(document.createElement('button'));
      saveButton.type = 'button';
      saveButton.setAttribute('data-save-page', '');
      var alreadySaved = isSaved(pagePath());
      saveButton.textContent = alreadySaved ? 'Saved. Remove from saved list' : 'Save this page';
      saveButton.setAttribute('aria-pressed', alreadySaved ? 'true' : 'false');
    }

    var savedLink = addItem(document.createElement('a'));
    savedLink.href = '/saved/';
    savedLink.textContent = 'Saved pages';

    var shortcuts = addItem(document.createElement('a'));
    shortcuts.href = '/shortcuts/';
    shortcuts.textContent = 'Keyboard shortcuts';

    bar.hidden = false;

    list.addEventListener('click', function (event) {
      var node = event.target;
      while (node && node !== list && node.tagName !== 'BUTTON') node = node.parentNode;
      if (!node || node.tagName !== 'BUTTON') return;
      var how = node.getAttribute('data-text-size');
      if (how) {
        var steps = ['normal', 'large', 'xlarge'];
        var at = steps.indexOf(currentTextSize());
        if (how === 'up') at = Math.min(steps.length - 1, at + 1);
        else if (how === 'down') at = Math.max(0, at - 1);
        else at = 0;
        applyTextSize(steps[at]);
        status(at === 0 ? 'Normal text size.' : 'Text size ' + (at + 1) + ' of ' + steps.length + '.');
        return;
      }
      if (node.hasAttribute('data-theme')) {
        var dark = !doc.classList.contains('dark');
        applyTheme(dark);
        status(dark ? 'Dark mode on.' : 'Light mode on.');
        return;
      }
      if (node.hasAttribute('data-spacing')) {
        var wide = !doc.classList.contains('spacing-wide');
        applySpacing(wide);
        status(wide ? 'Wider spacing on.' : 'Normal spacing on.');
        return;
      }
      if (node.hasAttribute('data-save-page')) {
        var nowSaved = toggleSaved();
        node.textContent = nowSaved ? 'Saved. Remove from saved list' : 'Save this page';
        node.setAttribute('aria-pressed', nowSaved ? 'true' : 'false');
        return;
      }
      if (node.hasAttribute('data-read-page')) readPageAloud(node);
    });
  }

  /* ---------- reading a page aloud ----------
     The browser's own speech, with the voice and speed left to the phone. It
     only ever starts when the visitor presses the button, and the same button
     stops it. */
  var readingAloud = false;

  function readPageAloud(button) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      status('This browser cannot read pages aloud.');
      return;
    }
    if (readingAloud) {
      window.speechSynthesis.cancel();
      readingAloud = false;
      button.textContent = 'Read this page aloud';
      button.setAttribute('aria-pressed', 'false');
      status('Stopped reading.');
      return;
    }
    var main = document.getElementById('main') || document.body;
    var text = (main.innerText || main.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text) { status('There is nothing on this page to read.'); return; }
    var spoken = new window.SpeechSynthesisUtterance(text);
    spoken.lang = doc.lang || 'en';
    spoken.onend = function () {
      readingAloud = false;
      button.textContent = 'Read this page aloud';
      button.setAttribute('aria-pressed', 'false');
      status('Finished reading the page.');
    };
    spoken.onerror = function () {
      readingAloud = false;
      button.textContent = 'Read this page aloud';
      button.setAttribute('aria-pressed', 'false');
      status('Reading stopped.');
    };
    window.speechSynthesis.speak(spoken);
    readingAloud = true;
    button.textContent = 'Stop reading';
    button.setAttribute('aria-pressed', 'true');
    status('Reading the page aloud. Press the same button to stop.');
  }

  window.addEventListener('pagehide', function () {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  });

  /* ---------- keyboard shortcuts ----------
     Alt with a number jumps to the parts of the page a keyboard user needs
     most. The list is on the shortcuts page. */
  document.addEventListener('keydown', function (event) {
    if (!event.altKey || event.ctrlKey || event.metaKey) return;
    var target = null;
    if (event.key === '1') target = document.getElementById('main');
    else if (event.key === '2') target = document.querySelector('[data-toolbar]');
    if (!target) return;
    event.preventDefault();
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus();
    target.scrollIntoView({ block: 'start' });
  });

  /* ---------- ads ----------
     The switch for advertising, and the only code on the site that puts an ad
     on a page.

     What is on: the house ads, which advertise Mezab's own apps and the tools
     here. Google's ads are off; `mode: 'house'` keeps that path unbuilt, and
     `enabled: false` is the whole switch that turns even the house ads off.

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
    skip: ['404.html', 'stats.html', 'rules.html']
  };

  /* The house ads. The words follow the house ads already on Blind Tech Hub
     Radio: say what it is, say what it does, say where to go, and no shouting.
     Each one is a single link made of real words, so a screen reader reads what
     it advertises and where it goes, and it costs one tab stop. */
  var HOUSE_ADS = {
    radio: {
      href: '/radio/',
      kicker: 'Blind Tech Hub Radio',
      headline: 'Music, stories and tech talk, on air now',
      line: 'Free and licensed, 6 AM to midnight, India time.',
      cta: 'Listen to Blind Tech Hub Radio'
    },
    bth: {
      href: '/app-blind-tech-hub/',
      kicker: 'Blind Tech Hub app',
      headline: 'One app that does many jobs',
      line: 'Screen recording, PDFs read aloud, notes, a talking camera and more.',
      cta: 'See the Blind Tech Hub app'
    },
    recorder: {
      href: '/app-ultra-screen-recorder/',
      kicker: 'Ultra Screen Recorder',
      headline: 'Record the screen without the chatter',
      line: 'Tones and vibration instead of speech, and a floating control button.',
      cta: 'See Ultra Screen Recorder'
    },
    easyphone: {
      href: '/easy-phone/',
      kicker: 'Easy Phone',
      headline: 'A phone app built for a screen reader',
      line: 'Dialling, contacts, recents and the keypad, every control named and spoken.',
      cta: 'See Easy Phone'
    },
    eloquence: {
      href: '/smart-eloquence/',
      kicker: 'Smart Eloquence',
      headline: 'A voice other apps can speak in',
      line: 'Choose it once in Android, then TalkBack speaks in it.',
      cta: 'See Smart Eloquence'
    },
    tools: {
      href: '/tools/',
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
    if (path.indexOf('/app-blind-tech-hub/') === 0 || path.indexOf('/app-blind-tech-hub.html') === 0) return 'recorder';
    if (path.indexOf('/app-ultra-screen-recorder/') === 0 || path.indexOf('/app-ultra-screen-recorder.html') === 0) return 'bth';
    if (path.indexOf('/apps/') === 0 || path.indexOf('/apps.html') === 0) return 'tools';
    if (path.indexOf('/install/') === 0 || path.indexOf('/install.html') === 0) return 'tools';
    if (path.indexOf('/tutorials/') === 0 || path.indexOf('/tutorials.html') === 0) return 'tools';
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
    if (/^\/(404|stats|rules)(\.html)?\/?$/i.test(window.location.pathname)) return;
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

  setupReadingOptions();
  setupSavedPage();
  setupAds();

  /* ---------- installable app and offline pages ----------
     The service worker keeps the stylesheet, scripts and icons on the phone and
     serves a page you have already opened when the connection drops. It stores
     nothing about the person using the site. Registering it is silent: no
     prompt, no notification, and the site works the same without it. */
  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    window.addEventListener('load', function () {
      try {
        navigator.serviceWorker.register('/sw.js').catch(function () {});
      } catch (e) {}
    });
  }

  /* ---------- private visitor counter ----------
     Nothing here is visible on the page. Two counts live on a free counter API:
     "views" for every page load, "devices" for a browser that has never been
     counted before. Both are fire and forget: a failure changes nothing.
     It runs after the page has loaded, and only when the browser is idle, so
     the count never competes with the page itself for bandwidth or CPU. */
  function countVisit() {
      try {
        if (/^\/stats(\/|\.html)?$/i.test(window.location.pathname)) return;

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
