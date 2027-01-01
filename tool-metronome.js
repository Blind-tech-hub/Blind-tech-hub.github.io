/* Blind Tech Hub: the metronome.
   Loaded only by its own page. The click is made by the browser itself. */
(function () {
  'use strict';

  var api = window.BTH || {};

  function setup() {
    var tempo = document.getElementById('metro-tempo');
    var beats = document.getElementById('metro-beats');
    var accent = document.getElementById('metro-accent');
    var speak = document.getElementById('metro-speak');
    var startButton = document.getElementById('metro-start');
    var stopButton = document.getElementById('metro-stop');
    var status = document.getElementById('metro-status');
    var beatText = document.getElementById('metro-beat');
    if (!startButton || !tempo) return;

    var context = null;
    var timer = null;
    var beat = 0;
    var running = false;

    function say(line) { if (status) status.textContent = line; }

    function click(accented) {
      if (!context) return;
      var osc = context.createOscillator();
      var gain = context.createGain();
      osc.type = 'square';
      osc.frequency.value = accented ? 1600 : 1000;
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(accented ? 0.25 : 0.12, context.currentTime + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.05);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      osc.stop(context.currentTime + 0.06);
    }

    function next() {
      if (!running) return;
      var perBar = Math.max(1, Math.min(12, parseInt(beats.value, 10) || 4));
      var bpm = Math.max(20, Math.min(300, parseInt(tempo.value, 10) || 90));
      beat = beat % perBar + 1;
      var accented = beat === 1 && accent && accent.checked;
      click(accented);
      if (beatText) {
        beatText.textContent = 'Beat ' + beat + ' of ' + perBar + (accented ? ', the first beat of the bar.' : '.');
        beatText.setAttribute('aria-live', speak && speak.checked ? 'polite' : 'off');
      }
      timer = window.setTimeout(next, 60000 / bpm);
    }

    function stopBeat(quiet) {
      running = false;
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (beatText) beatText.textContent = 'Stopped.';
      if (!quiet) say('The beat has stopped.');
    }

    startButton.addEventListener('click', function () {
      var bpm = parseInt(tempo.value, 10);
      if (!bpm || bpm < 20 || bpm > 300) { say('Set a tempo between 20 and 300 beats per minute first.'); return; }
      var Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) { say('This browser cannot play a beat. Try another browser.'); return; }
      if (!context) { try { context = new Audio(); } catch (e) { say('This browser cannot play a beat.'); return; } }
      if (context.state === 'suspended') { try { context.resume(); } catch (e) {} }
      if (running) { say('The beat is already running.'); return; }
      running = true;
      beat = 0;
      say('The beat is running at ' + bpm + ' beats per minute.');
      next();
    });

    stopButton.addEventListener('click', function () { stopBeat(false); });
    window.addEventListener('pagehide', function () { stopBeat(true); });
  }

  if (api.onReady) api.onReady(setup);
  else document.addEventListener('DOMContentLoaded', setup);
}());
