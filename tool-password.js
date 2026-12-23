/* Blind Tech Hub: the password tool.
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

  api.onReady(setupPassword);
}());
