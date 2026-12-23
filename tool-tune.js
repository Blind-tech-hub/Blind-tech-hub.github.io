/* Blind Tech Hub: the short tune tool.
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

  var NOTE_NAMES = ['C', 'C sharp', 'D', 'D sharp', 'E', 'F', 'F sharp', 'G', 'G sharp', 'A', 'A sharp', 'B'];

  var SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    pentatonic: [0, 2, 4, 7, 9],
  };

  var KEY_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  var SOUND_WORDS = { soft: 'soft and round', pluck: 'plucked and short', bell: 'a bell with a ring' };

  function seededRandom(seed) {
    var a = seed >>> 0;
    return function () {
      a += 0x6d2b79f5;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function setupMusic() {
    var keyPick = document.getElementById('music-key');
    var scalePick = document.getElementById('music-scale');
    var soundPick = document.getElementById('music-sound');
    var tempoPick = document.getElementById('music-tempo');
    var barsPick = document.getElementById('music-bars');
    var play = document.getElementById('music-play');
    var stop = document.getElementById('music-stop');
    var musicStatus = document.getElementById('music-status');
    if (!keyPick || !play) return;

    var context = null;

    function say(line) { musicStatus.textContent = line; }

    function stopTune(quiet) {
      if (context) {
        try { context.close(); } catch (err) {}
        context = null;
      }
      if (!quiet) say('Stopped.');
    }

    play.addEventListener('click', function () {
      var Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) {
        say('This browser cannot play sound from a page. Nothing was made.');
        return;
      }
      stopTune(true);
      var key = keyPick.value;
      var scale = scalePick.value;
      var sound = soundPick.value;
      var tempo = Number(tempoPick.value) || 100;
      var bars = Number(barsPick.value) || 8;
      var degrees = SCALES[scale];
      var root = KEY_OFFSETS[key];
      var beat = 60 / tempo;
      var settings = key + scale + sound + tempo + bars;
      var seed = 0;
      for (var c = 0; c < settings.length; c += 1) seed = (seed * 31 + settings.charCodeAt(c)) >>> 0;
      var random = seededRandom(seed);
      var count = bars * 4;
      var notes = [];
      var used = {};
      for (var i = 0; i < count; i += 1) {
        var degree = degrees[Math.floor(random() * degrees.length)];
        var octave = random() < 0.12 ? 12 : 0;
        var semitone = (root + degree + octave) % 12;
        used[semitone] = true;
        notes.push({ at: i * beat, midi: 48 + root + degree + octave });
      }
      var seconds = Math.round(count * beat);
      context = new Audio();
      var master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      var now = context.currentTime + 0.1;
      notes.forEach(function (note) {
        var freq = 440 * Math.pow(2, (note.midi - 69) / 12);
        var osc = context.createOscillator();
        var gain = context.createGain();
        osc.frequency.value = freq;
        if (sound === 'soft') {
          osc.type = 'sine';
          gain.gain.setValueAtTime(0.0001, now + note.at);
          gain.gain.exponentialRampToValueAtTime(0.9, now + note.at + 0.06);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + note.at + beat * 1.6);
        } else if (sound === 'pluck') {
          osc.type = 'triangle';
          gain.gain.setValueAtTime(0.9, now + note.at);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + note.at + beat * 0.55);
        } else {
          osc.type = 'sine';
          gain.gain.setValueAtTime(0.0001, now + note.at);
          gain.gain.exponentialRampToValueAtTime(0.8, now + note.at + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + note.at + beat * 2.4);
          var ring = context.createOscillator();
          var ringGain = context.createGain();
          ring.frequency.value = freq * 2.01;
          ringGain.gain.value = 0.25;
          ring.connect(ringGain);
          ringGain.connect(gain);
          ring.start(now + note.at);
          ring.stop(now + note.at + beat * 2.4);
        }
        osc.connect(gain);
        gain.connect(master);
        osc.start(now + note.at);
        osc.stop(now + note.at + beat * 2.6);
      });
      var names = Object.keys(used).map(function (s) { return NOTE_NAMES[s]; }).sort();
      var scaleWords = scale === 'major' ? 'major' : scale === 'minor' ? 'minor' : 'pentatonic';
      say('Playing a tune of ' + count + ' notes over ' + bars + ' bars, about ' + seconds + ' seconds, in ' + key + ' ' + scaleWords + ' at ' + tempo + ' beats a minute, with a ' + SOUND_WORDS[sound] + ' sound. The notes it uses are ' + names.join(', ') + '.');
      setTimeout(function () {
        if (context) {
          stopTune(true);
          say('The tune has finished. About ' + seconds + ' seconds, in ' + key + ' ' + scaleWords + ', with a ' + SOUND_WORDS[sound] + ' sound. Play it again, or change a setting for a different one.');
        }
      }, (seconds + 1) * 1000);
    });

    if (stop) stop.addEventListener('click', function () { stopTune(false); });
  }

  api.onReady(setupMusic);
}());
