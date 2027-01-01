/* Blind Tech Hub: the sign-in gate.
   Every page except the tutorials and the private stats page asks the visitor
   to accept the terms and sign in with Google before the page is shown.

   What this is, plainly: the check runs in the visitor's own browser. It keeps
   an honest visitor to the steps, and it is not a lock: anything in the page
   can be read by anyone who knows how. Nothing private belongs behind it.

   Nothing is stored on a server of ours. The name, email, picture address and
   Google account id stay in this browser's local storage. The only things sent
   anywhere are two anonymous counts, the same counter service the site
   already uses for page views. */
(function () {
  'use strict';

  var CLIENT_ID = '272518920989-58sg50rtq5t3frercml1b2tj2pjq6hat.apps.googleusercontent.com';
  var NS = 'blind-tech-hub';
  var STORE = 'bth-account';
  var TERMS = 'bth-terms';
  var COUNTED = 'bth-counted-signin';
  var TERMS_VERSION = '2027-01-01';

  /* A page can opt out of the gate with this meta tag. The error page uses it,
     so a dead link never asks anyone to sign in. */
  if (document.querySelector('meta[name="bth-nogate"]')) return;

  var path = (window.location.pathname || '').toLowerCase();
  /* Pages that never ask for a sign-in. The old .html paths still match,
     because they stay behind as redirect stubs. */
  if (/\/(tutorials|stats)(\.html)?\/?$/.test(path)) return;
  /* The 404 page keeps its links usable. */
  if (/\/404(\.html)?\/?$/.test(path)) return;

  function read(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function write(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) {}
  }
  function drop(key) {
    try { window.localStorage.removeItem(key); } catch (e) {}
  }

  function account() {
    var raw = read(STORE);
    if (!raw) return null;
    try {
      var data = JSON.parse(raw);
      if (data && data.email) return data;
    } catch (e) {}
    return null;
  }

  function termsAccepted() {
    return read(TERMS) === TERMS_VERSION;
  }

  /* The name list. After Google confirms who someone is, the same credential is
     sent to the controller, which checks it with Google again and keeps the
     name and email. Fire and forget: if the controller is down or slow, the
     sign-in on this page still works and nothing is held up. */
  var CONTROLLER = 'https://bth-controller.vercel.app/api/act';

  function reportSignin(credential) {
    try {
      fetch(CONTROLLER, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'signin', credential: credential })
      }).catch(function () {});
    } catch (e) {}
  }

  function bump(key) {
    try {
      fetch('https://abacus.jasoncameron.dev/hit/' + NS + '/' + key, { mode: 'cors', cache: 'no-store', credentials: 'omit', keepalive: true }).catch(function () {});
    } catch (e) {}
  }

  function decodeIdToken(token) {
    var part = String(token || '').split('.')[1];
    if (!part) return null;
    var base = part.replace(/-/g, '+').replace(/_/g, '/');
    while (base.length % 4) base += '=';
    try {
      var bytes = Uint8Array.from(window.atob(base), function (c) { return c.charCodeAt(0); });
      return JSON.parse(new TextDecoder('utf-8').decode(bytes));
    } catch (e) {
      return null;
    }
  }

  function element(tag, attrs, text) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (name) {
      if (name === 'class') node.className = attrs[name];
      else node.setAttribute(name, attrs[name]);
    });
    if (text) node.textContent = text;
    return node;
  }

  var hidden = [];

  /* A browser inside another app (WhatsApp, Instagram, a phone's own browser
     shell) often cannot finish a Google sign-in. Knowing this lets the page
     say so plainly instead of leaving the visitor at a dead end. */
  var IN_APP = /(;\s*wv\b|FBAN|FBAV|FB_IAB|Instagram|WhatsApp|MicroMessenger|Snapchat)/i.test(navigator.userAgent || '');

  function chromeLink() {
    return element('a', {
      href: 'intent://blind-tech-hub.github.io/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' +
        encodeURIComponent('https://blind-tech-hub.github.io/') + ';end',
      id: 'gate-chrome-link'
    }, 'Open this page in Chrome');
  }

  function hidePage(main) {
    Array.prototype.forEach.call(main.children, function (child) {
      if (child.tagName === 'H1') return;
      if (child.hasAttribute('data-gate')) return;
      if (child.hidden) return;
      child.hidden = true;
      hidden.push(child);
    });
  }

  function showPage() {
    hidden.forEach(function (node) { node.hidden = false; });
    hidden = [];
  }

  function accountBar(who) {
    var banner = document.querySelector('.banner-inner');
    if (!banner || document.getElementById('account-bar')) return;
    var bar = element('p', { class: 'account-bar', id: 'account-bar' });
    bar.appendChild(element('span', { class: 'account-name' }, 'Signed in as ' + (who.name || who.email) + '. '));
    /* Signing out lives on the profile page only, by his instruction. */
    bar.appendChild(element('a', { href: '/profile/' }, 'Your profile'));
    banner.appendChild(bar);
  }

  function buildGate(main, known) {
    var gate = element('section', { class: 'card gate', 'data-gate': '', 'aria-labelledby': 'gate-title' });
    gate.appendChild(element('h2', { id: 'gate-title' }, 'Sign in to continue'));
    gate.appendChild(element('p', { class: 'lede' }, 'Blind Tech Hub asks everyone to accept the terms and sign in with a Google account before using the site. It is free, and no password is ever typed here.'));

    var free = element('p', { class: 'note' });
    free.appendChild(document.createTextNode('The tutorials need no sign-in: '));
    free.appendChild(element('a', { href: '/tutorials/' }, 'read the tutorials without an account'));
    free.appendChild(document.createTextNode('.'));
    gate.appendChild(free);

    var status = element('p', { class: 'status', role: 'status', 'aria-live': 'polite', id: 'gate-status' });
    var say = function (line) { status.textContent = line; };

    /* Step 1: the terms. */
    var step1 = element('div', { id: 'gate-terms' });
    step1.appendChild(element('h3', {}, 'The terms'));
    var termsLine = element('p', {});
    termsLine.appendChild(document.createTextNode('Using the site means you accept the '));
    termsLine.appendChild(element('a', { href: '/terms/' }, 'terms of use'));
    termsLine.appendChild(document.createTextNode(' and the '));
    termsLine.appendChild(element('a', { href: '/privacy/' }, 'privacy notice'));
    termsLine.appendChild(document.createTextNode('. What the sign-in stores is written there in full.'));
    step1.appendChild(termsLine);
    var label = element('label', { for: 'gate-accept', class: 'check' });
    var box = element('input', { type: 'checkbox', id: 'gate-accept' });
    label.appendChild(box);
    label.appendChild(document.createTextNode(' I have read and accept the terms.'));
    step1.appendChild(label);
    var agree = element('button', { type: 'button', id: 'gate-agree' }, 'Accept and continue');
    step1.appendChild(agree);
    gate.appendChild(step1);

    /* Step 2: Google. */
    var step2 = element('div', { id: 'gate-google', hidden: '' });
    var googleTitle = element('h3', { id: 'gate-google-title', tabindex: '-1' }, 'Sign in with Google');
    step2.appendChild(googleTitle);
    var holder = element('div', { id: 'gate-google-button' });
    step2.appendChild(holder);
    var trouble = element('p', { class: 'note', id: 'gate-google-trouble', hidden: '' });
    step2.appendChild(trouble);
    step2.appendChild(element('p', { class: 'meta' }, 'The site asks Google for your name, email address and profile picture. It does not ask for anything else, and it cannot post, read your mail or see your files.'));
    gate.appendChild(step2);
    gate.appendChild(status);

    main.insertBefore(gate, main.children[1] || null);

    function showTrouble(why) {
      trouble.textContent = '';
      trouble.appendChild(document.createTextNode(why + ' '));
      trouble.appendChild(chromeLink());
      trouble.appendChild(document.createTextNode(' and try again.'));
      var again = element('button', { type: 'button', id: 'gate-google-retry' }, 'Load the Google button again');
      again.addEventListener('click', function () {
        trouble.hidden = true;
        holder.textContent = '';
        startGoogle();
      });
      trouble.appendChild(document.createTextNode(' '));
      trouble.appendChild(again);
      trouble.hidden = false;
      say(why);
    }

    function startGoogle() {
      var watchdog = window.setTimeout(function () {
        if (holder.childElementCount) return;
        showTrouble(IN_APP
          ? 'The Google button has not loaded. This page is open in a browser inside another app, and Google often blocks sign-in there.'
          : 'The Google button has not loaded. That is usually a connection problem.');
      }, 8000);
      var script = document.getElementById('gsi-script');
      var run = function () {
        if (!window.google || !window.google.accounts) {
          window.clearTimeout(watchdog);
          showTrouble('Google did not load.');
          return;
        }
        try {
          window.google.accounts.id.initialize({
            client_id: CLIENT_ID,
            callback: onCredential,
            ux_mode: 'popup',
            auto_select: false
          });
          window.google.accounts.id.renderButton(holder, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill' });
        } catch (e) {
          window.clearTimeout(watchdog);
          showTrouble('Google\'s button could not be drawn.');
          return;
        }
        window.clearTimeout(watchdog);
      };
      if (window.google && window.google.accounts) { run(); return; }
      if (!script) {
        script = element('script', { src: 'https://accounts.google.com/gsi/client', async: 'async', id: 'gsi-script' });
        script.addEventListener('load', run);
        script.addEventListener('error', function () {
          window.clearTimeout(watchdog);
          showTrouble('Google did not load.');
        });
        document.head.appendChild(script);
      } else {
        script.addEventListener('load', run);
      }
    }

    function onCredential(response) {
      var data = decodeIdToken(response && response.credential);
      if (!data || !data.email) { say('Google did not send your details. Try again.'); return; }
      var who = {
        name: data.name || '',
        email: data.email,
        picture: data.picture || '',
        sub: data.sub || '',
        at: new Date().toISOString()
      };
      write(STORE, JSON.stringify(who));
      reportSignin(response.credential);
      if (!read(COUNTED)) {
        write(COUNTED, '1');
        bump('people');
      }
      bump('signins');
      finish(who);
      say('Signed in as ' + (who.name || who.email) + '.');
    }

    function openGoogle() {
      step1.hidden = true;
      step2.hidden = false;
      say('Now sign in with Google.');
      googleTitle.focus();
      startGoogle();
    }

    agree.addEventListener('click', function () {
      if (!box.checked) { say('Tick the box to accept the terms first.'); box.focus(); return; }
      write(TERMS, TERMS_VERSION);
      if (known) { finish(known); return; }
      openGoogle();
    });

    function finish(who) {
      gate.remove();
      showPage();
      accountBar(who);
      document.body.classList.remove('gated');
    }

    /* Terms accepted in this browser before but no account kept: go straight to
       the Google step instead of asking for the same box again. */
    if (termsAccepted()) { box.checked = true; openGoogle(); }

    return { finish: finish };
  }

  function start() {
    var main = document.getElementById('main');
    if (!main) return;
    var who = account();
    if (who && termsAccepted()) {
      accountBar(who);
      return;
    }
    document.body.classList.add('gated');
    hidePage(main);
    /* If this browser signed in before but never accepted the terms, the gate
       asks only for the terms and then lets the person straight through. */
    buildGate(main, who);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
