/* Blind Tech Hub: the tone generator.
   Loaded only by its own page. The sound is made by the browser itself. */
(function () {
  'use strict';

  var api = window.BTH || {};

  function setup() {
    var frequency = document.getElementById('tone-frequency');
    var wave = document.getElementById('tone-wave');
    var volume = document.getElementById('tone-volume');
    var length = document.getElementById('tone-length');
    var play = document.getElementById('tone-play');
    var stop = document.getElementById('tone-stop');
    var status = document.getElementById('tone-status');
    if (!play || !frequency) return;

    var context = null;
    var oscillator = null;
    var gain = null;
    var timer = null;

    function say(line) { if (status) status.textContent = line; }

    function stopTone(quiet) {
      if (timer) { window.clearTimeout(timer); timer = null; }
      if (oscillator) {
        try { oscillator.stop(); } catch (e) {}
        try { oscillator.disconnect(); } catch (e) {}
        oscillator = null;
      }
      if (gain) { try { gain.disconnect(); } catch (e) {} gain = null; }
      if (!quiet) say('The tone has stopped.');
    }

    play.addEventListener('click', function () {
      var hertz = parseInt(frequency.value, 10);
      if (!hertz || hertz < 20 || hertz > 18000) {
        say('Set a frequency between 20 and 18000 hertz first.');
        return;
      }
      var level = Math.max(0, Math.min(100, parseInt(volume.value, 10) || 0));
      if (!level) { say('The volume is at 0, so nothing would be heard. Raise the volume first.'); return; }

      stopTone(true);
      var Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) { say('This browser cannot make tones. Try another browser.'); return; }
      if (!context) { try { context = new Audio(); } catch (e) { say('This browser cannot make tones.'); return; } }
      if (context.state === 'suspended') { try { context.resume(); } catch (e) {} }

      oscillator = context.createOscillator();
      gain = context.createGain();
      oscillator.type = wave ? wave.value : 'sine';
      oscillator.frequency.value = hertz;
      var loudness = Math.pow(level / 100, 2) * 0.25;
      gain.gain.value = loudness;
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();

      var shape = wave ? wave.options[wave.selectedIndex].text.split(',')[0] : 'sine';
      var seconds = length ? parseInt(length.value, 10) : 0;
      say('Playing ' + hertz + ' hertz, ' + shape + ', at volume ' + level + (seconds ? ', for ' + seconds + (seconds === 1 ? ' second.' : ' seconds.') : ', until you stop it.'));

      if (seconds > 0) {
        timer = window.setTimeout(function () { stopTone(true); say('The ' + seconds + ' second tone has finished.'); }, seconds * 1000);
      }
    });

    stop.addEventListener('click', function () { stopTone(false); });

    window.addEventListener('pagehide', function () { stopTone(true); });
  }

  if (api.onReady) api.onReady(setup);
  else document.addEventListener('DOMContentLoaded', setup);
}());
