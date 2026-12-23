/* Blind Tech Hub: the shorten a link tool.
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

  api.onReady(setupShorten);
}());
