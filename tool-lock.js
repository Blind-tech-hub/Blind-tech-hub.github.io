/* Blind Tech Hub: the lock text tool.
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

  api.onReady(setupLock);
}());
