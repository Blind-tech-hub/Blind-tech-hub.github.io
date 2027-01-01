/* Blind Tech Hub: random numbers.
   Loaded only by its own page. The numbers come from the browser's own random
   source and never leave the device. */
(function () {
  'use strict';

  var api = window.BTH || {};

  function setup() {
    var min = document.getElementById('random-min');
    var max = document.getElementById('random-max');
    var count = document.getElementById('random-count');
    var repeat = document.getElementById('random-repeat');
    var pick = document.getElementById('random-pick');
    var clear = document.getElementById('random-clear');
    var status = document.getElementById('random-status');
    var list = document.getElementById('random-list');
    var empty = document.getElementById('random-empty');
    if (!pick || !min || !max) return;

    function say(line) { if (status) status.textContent = line; }

    function randomBetween(low, high) {
      if (window.crypto && window.crypto.getRandomValues) {
        var range = high - low + 1;
        var limit = Math.floor(4294967296 / range) * range;
        var buffer = new Uint32Array(1);
        var value;
        do { window.crypto.getRandomValues(buffer); value = buffer[0]; } while (value >= limit);
        return low + (value % range);
      }
      return low + Math.floor(Math.random() * (high - low + 1));
    }

    pick.addEventListener('click', function () {
      var low = Math.round(parseFloat(min.value));
      var high = Math.round(parseFloat(max.value));
      var many = Math.round(parseFloat(count.value));
      if (isNaN(low) || isNaN(high)) { say('Set the lowest and the highest number first.'); return; }
      if (low > high) { var t = low; low = high; high = t; }
      if (isNaN(many) || many < 1) many = 1;
      if (many > 100) many = 100;
      var allowRepeat = repeat && repeat.checked;
      var possible = high - low + 1;
      if (!allowRepeat && many > possible) {
        say('There are only ' + possible + ' different numbers between ' + low + ' and ' + high + ', so ' + many + ' without repeats is not possible. Lower the count or allow repeats.');
        return;
      }
      var picked = [];
      var pool = null;
      if (!allowRepeat) {
        pool = [];
        for (var n = low; n <= high; n += 1) pool.push(n);
      }
      for (var i = 0; i < many; i += 1) {
        if (allowRepeat) picked.push(randomBetween(low, high));
        else {
          var index = randomBetween(0, pool.length - 1);
          picked.push(pool[index]);
          pool.splice(index, 1);
        }
      }
      if (list) {
        list.textContent = '';
        picked.forEach(function (number) { var li = document.createElement('li'); li.textContent = String(number); list.appendChild(li); });
      }
      if (empty) empty.hidden = true;
      var words = picked.join(', ');
      say('Picked ' + picked.length + (picked.length === 1 ? ' number' : ' numbers') + ' between ' + low + ' and ' + high + ': ' + words + '.');
    });

    clear.addEventListener('click', function () {
      if (list) list.textContent = '';
      if (empty) empty.hidden = false;
      say('Cleared. Nothing picked.');
    });
  }

  if (api.onReady) api.onReady(setup);
  else document.addEventListener('DOMContentLoaded', setup);
}());
