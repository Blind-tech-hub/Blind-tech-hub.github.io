/* Blind Tech Hub: the timer and stopwatch.
   Loaded only by its own page, so every other page stays light.
   The shared helpers (status, onReady) come from site.js. */
(function () {
  'use strict';

  var api = window.BTH || {};

  function setup() {
    var minutes = document.getElementById('timer-minutes');
    var seconds = document.getElementById('timer-seconds');
    var startButton = document.getElementById('timer-start');
    var pauseButton = document.getElementById('timer-pause');
    var resetButton = document.getElementById('timer-reset');
    var status = document.getElementById('timer-status');
    var display = document.getElementById('timer-display');
    if (!minutes || !startButton || !display) return;

    var remaining = 0;
    var endAt = 0;
    var ticker = null;
    var running = false;
    var announced = {};

    function say(line) { if (status) status.textContent = line; }

    function words(ms) {
      var total = Math.max(0, Math.round(ms / 1000));
      var mins = Math.floor(total / 60);
      var secs = total % 60;
      if (mins && secs) return mins + (mins === 1 ? ' minute' : ' minutes') + ' and ' + secs + (secs === 1 ? ' second' : ' seconds');
      if (mins) return mins + (mins === 1 ? ' minute' : ' minutes');
      return secs + (secs === 1 ? ' second' : ' seconds');
    }

    function show() {
      display.textContent = 'Time left: ' + words(remaining) + '.';
    }

    function stopTicker() {
      if (ticker) { window.clearInterval(ticker); ticker = null; }
    }

    function tick() {
      remaining = endAt - Date.now();
      if (remaining <= 0) {
        remaining = 0;
        show();
        stopTicker();
        running = false;
        pauseButton.textContent = 'Pause or resume';
        say('The time is up.');
        return;
      }
      show();
      var secs = Math.ceil(remaining / 1000);
      if (secs === 60 && !announced[60]) { announced[60] = true; say('One minute left.'); }
      if (secs === 30 && !announced[30]) { announced[30] = true; say('30 seconds left.'); }
      if (secs === 10 && !announced[10]) { announced[10] = true; say('10 seconds left.'); }
      if (secs <= 5 && secs >= 1 && !announced[secs]) { announced[secs] = true; say(secs + (secs === 1 ? ' second left.' : ' seconds left.')); }
    }

    startButton.addEventListener('click', function () {
      var mins = Math.max(0, Math.min(999, parseInt(minutes.value, 10) || 0));
      var secs = Math.max(0, Math.min(59, parseInt(seconds.value, 10) || 0));
      var total = (mins * 60 + secs) * 1000;
      if (!total) { say('Set the minutes or the seconds first, then start the timer.'); return; }
      stopTicker();
      announced = {};
      remaining = total;
      endAt = Date.now() + total;
      running = true;
      pauseButton.textContent = 'Pause';
      show();
      say('Timer started: ' + words(total) + '.');
      ticker = window.setInterval(tick, 200);
    });

    pauseButton.addEventListener('click', function () {
      if (running) {
        stopTicker();
        running = false;
        remaining = Math.max(0, endAt - Date.now());
        pauseButton.textContent = 'Resume';
        say('Timer paused with ' + words(remaining) + ' left.');
        return;
      }
      if (remaining > 0) {
        endAt = Date.now() + remaining;
        running = true;
        pauseButton.textContent = 'Pause';
        say('Timer running again with ' + words(remaining) + ' left.');
        ticker = window.setInterval(tick, 200);
      }
    });

    resetButton.addEventListener('click', function () {
      stopTicker();
      running = false;
      announced = {};
      remaining = 0;
      pauseButton.textContent = 'Pause or resume';
      var mins = Math.max(0, Math.min(999, parseInt(minutes.value, 10) || 0));
      var secs = Math.max(0, Math.min(59, parseInt(seconds.value, 10) || 0));
      display.textContent = 'Time left: ' + words((mins * 60 + secs) * 1000) + '.';
      say('Timer reset.');
    });

    /* ---------- stopwatch ---------- */

    var swStart = document.getElementById('stopwatch-start');
    var swStop = document.getElementById('stopwatch-stop');
    var swLap = document.getElementById('stopwatch-lap');
    var swReset = document.getElementById('stopwatch-reset');
    var swStatus = document.getElementById('stopwatch-status');
    var swDisplay = document.getElementById('stopwatch-display');
    var laps = document.getElementById('stopwatch-laps');
    var lapsEmpty = document.getElementById('stopwatch-laps-empty');
    if (!swStart || !swDisplay) return;

    var swRunning = false;
    var swStartedAt = 0;
    var swElapsed = 0;
    var swTicker = null;
    var lapCount = 0;
    var lastLapTotal = 0;

    function swSay(line) { if (swStatus) swStatus.textContent = line; }

    function swWords(ms) {
      var tenths = Math.round(ms / 100) / 10;
      if (tenths < 60) return tenths + (tenths === 1 ? ' second' : ' seconds');
      var mins = Math.floor(tenths / 60);
      var secs = Math.round((tenths - mins * 60) * 10) / 10;
      return mins + (mins === 1 ? ' minute' : ' minutes') + ' and ' + secs + ' seconds';
    }

    function swShow() {
      var now = swElapsed + (swRunning ? Date.now() - swStartedAt : 0);
      swDisplay.textContent = 'Elapsed: ' + swWords(now) + '.';
    }

    function swStopTicker() { if (swTicker) { window.clearInterval(swTicker); swTicker = null; } }

    swStart.addEventListener('click', function () {
      if (swRunning) { swSay('The stopwatch is already running.'); return; }
      swStartedAt = Date.now();
      swRunning = true;
      swShow();
      swSay('Stopwatch started.');
      swTicker = window.setInterval(swShow, 100);
    });

    swStop.addEventListener('click', function () {
      if (!swRunning) { swSay('The stopwatch is not running.'); return; }
      swElapsed += Date.now() - swStartedAt;
      swRunning = false;
      swStopTicker();
      swShow();
      swSay('Stopwatch stopped at ' + swWords(swElapsed) + '.');
    });

    swLap.addEventListener('click', function () {
      if (!swRunning) { swSay('Start the stopwatch before taking a lap.'); return; }
      var total = swElapsed + (Date.now() - swStartedAt);
      var lap = total - lastLapTotal;
      lastLapTotal = total;
      lapCount += 1;
      var item = document.createElement('li');
      item.textContent = 'Lap ' + lapCount + ': ' + swWords(lap) + ', ' + swWords(total) + ' in all.';
      if (laps) laps.appendChild(item);
      if (lapsEmpty) lapsEmpty.hidden = true;
      swSay('Lap ' + lapCount + ' taken at ' + swWords(total) + '.');
    });

    swReset.addEventListener('click', function () {
      swRunning = false;
      swStopTicker();
      swElapsed = 0;
      lapCount = 0;
      lastLapTotal = 0;
      if (laps) laps.textContent = '';
      if (lapsEmpty) lapsEmpty.hidden = false;
      swDisplay.textContent = 'Elapsed: 0 seconds.';
      swSay('Stopwatch reset.');
    });

    swShow();
    show();
  }

  if (api.onReady) api.onReady(setup);
  else document.addEventListener('DOMContentLoaded', setup);
}());
