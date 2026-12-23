/* Blind Tech Hub: trim an audio file.
   Opens a sound file from the phone, cuts the start and the end, plays the
   part you keep, and saves it as a WAV. The file never leaves the phone: the
   browser decodes it and this page writes the new file itself.
   The shared helpers come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var status = api.status;

  var buffer = null;
  var fileName = '';
  var start = 0;
  var end = 0;
  var source = null;
  var context = null;
  var downloadUrl = null;

  function audioContext() {
    if (context) return context;
    var Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    return context;
  }

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function spoken(seconds) {
    if (!isFinite(seconds) || seconds < 0) seconds = 0;
    var total = Math.round(seconds * 10) / 10;
    var minutes = Math.floor(total / 60);
    var rest = Math.round((total - minutes * 60) * 10) / 10;
    if (!minutes) return rest + (rest === 1 ? ' second' : ' seconds');
    if (!rest) return plural(minutes, 'minute');
    return plural(minutes, 'minute') + ' and ' + rest + (rest === 1 ? ' second' : ' seconds');
  }

  function clock(seconds) {
    var total = Math.max(0, Math.round(seconds * 10) / 10);
    var minutes = Math.floor(total / 60);
    var rest = Math.round((total - minutes * 60) * 10) / 10;
    var text = String(rest);
    if (rest < 10) text = '0' + text;
    if (text.indexOf('.') === -1) text += '.0';
    return minutes + ':' + text;
  }

  function parseTime(text) {
    var value = String(text || '').trim().replace(',', '.');
    if (!value) return NaN;
    if (value.indexOf(':') !== -1) {
      var parts = value.split(':');
      var minutes = Number(parts[0]);
      var seconds = Number(parts[1]);
      if (isNaN(minutes) || isNaN(seconds)) return NaN;
      return minutes * 60 + seconds;
    }
    var number = Number(value);
    return isNaN(number) ? NaN : number;
  }

  function clamp(value, low, high) {
    return Math.min(high, Math.max(low, value));
  }

  function show() {
    var lengthNode = document.getElementById('trim-length');
    var selectionNode = document.getElementById('trim-selection');
    var startBox = document.getElementById('trim-start');
    var endBox = document.getElementById('trim-end');
    if (!buffer) return;
    if (lengthNode) lengthNode.textContent = spoken(buffer.duration) + ' (' + clock(buffer.duration) + ')';
    if (selectionNode) {
      selectionNode.textContent = end > start
        ? spoken(end - start) + ' (' + clock(start) + ' to ' + clock(end) + ')'
        : 'Nothing: the end is before the start.';
    }
    if (startBox && document.activeElement !== startBox) startBox.value = clock(start);
    if (endBox && document.activeElement !== endBox) endBox.value = clock(end);
  }

  function stopSound() {
    if (source) {
      try { source.stop(); } catch (e) {}
      source = null;
    }
  }

  function play(from, to) {
    var ctx = audioContext();
    if (!ctx || !buffer) return false;
    stopSound();
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.onended = function () { source = null; };
    source.start(0, from, Math.max(0.05, to - from));
    return true;
  }

  /* A WAV file: a 44 byte header, then the samples as 16 bit numbers, one
     after another for each channel. */
  function makeWav(buffer, from, to) {
    var channels = Math.min(2, buffer.numberOfChannels);
    var rate = buffer.sampleRate;
    var first = Math.floor(from * rate);
    var last = Math.floor(to * rate);
    var frames = Math.max(0, last - first);
    var bytes = frames * channels * 2;
    var view = new DataView(new ArrayBuffer(44 + bytes));
    var writeText = function (at, text) {
      for (var i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i));
    };

    writeText(0, 'RIFF');
    view.setUint32(4, 36 + bytes, true);
    writeText(8, 'WAVE');
    writeText(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channels, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, rate * channels * 2, true);
    view.setUint16(32, channels * 2, true);
    view.setUint16(34, 16, true);
    writeText(36, 'data');
    view.setUint32(40, bytes, true);

    var data = [];
    for (var c = 0; c < channels; c++) data.push(buffer.getChannelData(c));
    var at = 44;
    for (var frame = 0; frame < frames; frame++) {
      for (var channel = 0; channel < channels; channel++) {
        var sample = data[channel][first + frame] || 0;
        sample = Math.max(-1, Math.min(1, sample));
        view.setInt16(at, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
        at += 2;
      }
    }
    return new Blob([view.buffer], { type: 'audio/wav' });
  }

  function sizeText(bytes) {
    if (bytes > 1024 * 1024) return (Math.round(bytes / (1024 * 1024) * 10) / 10) + ' megabytes';
    return Math.round(bytes / 1024) + ' kilobytes';
  }

  function setup() {
    var picker = document.getElementById('trim-file');
    var startBox = document.getElementById('trim-start');
    var endBox = document.getElementById('trim-end');
    var makeButton = document.getElementById('trim-make');
    var link = document.getElementById('trim-download');
    var note = document.getElementById('trim-save-note');
    if (!picker) return;

    picker.addEventListener('change', function () {
      var file = picker.files && picker.files[0];
      if (!file) return;
      var ctx = audioContext();
      if (!ctx) {
        status('This browser cannot read sound files, so there is nothing I can do with that file.');
        return;
      }
      fileName = file.name.replace(/\.[^.]+$/, '');
      status('Reading ' + file.name + '. It stays on this phone.');
      var reader = new FileReader();
      reader.onload = function () {
        var data = reader.result;
        var done = function (decoded) {
          buffer = decoded;
          start = 0;
          end = decoded.duration;
          if (link) { link.hidden = true; link.removeAttribute('href'); }
          if (note) note.textContent = 'Nothing saved yet.';
          show();
          status('Opened ' + file.name + '. It is ' + spoken(decoded.duration)
            + ' long, in ' + plural(Math.min(2, decoded.numberOfChannels), 'channel')
            + '. The whole file is kept for now.');
        };
        var failed = function () {
          status('That file could not be read as sound. Try another file: MP3, M4A and WAV all work in Chrome.');
        };
        var promise = ctx.decodeAudioData(data.slice(0), done, failed);
        if (promise && promise.then) promise.then(done).catch(failed);
      };
      reader.onerror = function () {
        status('That file could not be read from the phone.');
      };
      reader.readAsArrayBuffer(file);
    });

    function setStart(value) {
      if (!buffer) return;
      start = clamp(value, 0, buffer.duration);
      if (end < start) end = start;
      show();
      status('The start is now ' + clock(start) + ', and you keep ' + spoken(end - start) + '.');
    }

    function setEnd(value) {
      if (!buffer) return;
      end = clamp(value, 0, buffer.duration);
      if (start > end) start = end;
      show();
      status('The end is now ' + clock(end) + ', and you keep ' + spoken(end - start) + '.');
    }

    if (startBox) {
      startBox.addEventListener('change', function () {
        var value = parseTime(startBox.value);
        if (isNaN(value)) {
          status('That is not a time I can read. Use seconds like 12.5, or minutes and seconds like 1:23.5.');
          show();
          return;
        }
        setStart(value);
      });
    }
    if (endBox) {
      endBox.addEventListener('change', function () {
        var value = parseTime(endBox.value);
        if (isNaN(value)) {
          status('That is not a time I can read. Use seconds like 12.5, or minutes and seconds like 1:23.5.');
          show();
          return;
        }
        setEnd(value);
      });
    }

    function nudge(which, amount) {
      if (!buffer) {
        status('Open a file first, then the start and end can be moved.');
        return;
      }
      if (which === 'start') setStart(start + amount);
      else setEnd(end + amount);
    }

    var pairs = [['trim-start-back', 'start', -5], ['trim-start-fwd', 'start', 5],
      ['trim-end-back', 'end', -5], ['trim-end-fwd', 'end', 5]];
    pairs.forEach(function (pair) {
      var button = document.getElementById(pair[0]);
      if (button) button.addEventListener('click', function () { nudge(pair[1], pair[2]); });
    });

    var all = document.getElementById('trim-all');
    if (all) {
      all.addEventListener('click', function () {
        if (!buffer) {
          status('Open a file first.');
          return;
        }
        start = 0;
        end = buffer.duration;
        show();
        status('Keeping the whole file, ' + spoken(buffer.duration) + '.');
      });
    }

    var playAll = document.getElementById('trim-play-all');
    if (playAll) {
      playAll.addEventListener('click', function () {
        if (!buffer) { status('Open a file first.'); return; }
        if (play(0, buffer.duration)) status('Playing the whole file.');
      });
    }

    var playPart = document.getElementById('trim-play-part');
    if (playPart) {
      playPart.addEventListener('click', function () {
        if (!buffer) { status('Open a file first.'); return; }
        if (end - start < 0.05) { status('There is nothing to play: the end is before the start.'); return; }
        if (play(start, end)) status('Playing the part you keep, ' + spoken(end - start) + ' from ' + clock(start) + '.');
      });
    }

    var stopButton = document.getElementById('trim-stop');
    if (stopButton) {
      stopButton.addEventListener('click', function () {
        stopSound();
        status('Stopped.');
      });
    }

    if (makeButton) {
      makeButton.addEventListener('click', function () {
        if (!buffer) { status('Open a file first.'); return; }
        if (end - start < 0.05) {
          status('There is nothing to keep: the end is at or before the start. Move one of them and try again.');
          return;
        }
        var blob = makeWav(buffer, start, end);
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        downloadUrl = URL.createObjectURL(blob);
        if (link) {
          link.href = downloadUrl;
          link.download = (fileName || 'audio') + '-trimmed.wav';
          link.textContent = 'Save ' + link.download + ', ' + sizeText(blob.size);
          link.hidden = false;
        }
        if (note) note.textContent = 'Ready: ' + sizeText(blob.size) + ', ' + spoken(end - start) + ' long. The link above saves it.';
        status('Trimmed. The file is ' + sizeText(blob.size) + ' and ' + spoken(end - start)
          + ' long. Use the link under Save it to put it on your phone.');
        if (link) link.focus();
      });
    }

    show();
  }

  api.onReady(setup);
}());
