/* Blind Tech Hub: the numbers to words tool.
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

  api.onReady(setupNumbers);
}());
