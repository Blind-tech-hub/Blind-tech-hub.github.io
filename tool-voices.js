/* Blind Tech Hub: compare the voices on this phone.
   The same sentence in each voice the browser offers, one at a time or all
   in a row, so you can pick the one you like. Everything runs in this page.
   The shared helpers (status, read, write, doc, speech) come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var status = api.status;
  var speech = api.speech;

  var queue = [];
  var index = 0;
  var playing = false;

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function rate() {
    var slider = document.getElementById('voice-rate');
    var value = slider ? Number(slider.value) : 1;
    if (!value || value < 0.5 || value > 2) value = 1;
    return value;
  }

  function sentence() {
    var node = document.getElementById('voice-text');
    var text = node ? node.value.trim() : '';
    return text;
  }

  function sortedVoices() {
    if (!speech) return [];
    var all = speech.getVoices() || [];
    var list = Array.prototype.slice.call(all);
    /* The voice the browser already uses comes first, because that is the one
       the phone is speaking with now. The rest are grouped by language. */
    list.sort(function (a, b) {
      if (a.default !== b.default) return a.default ? -1 : 1;
      var left = (a.lang || '') + ' ' + (a.name || '');
      var right = (b.lang || '') + ' ' + (b.name || '');
      return left.localeCompare(right);
    });
    return list;
  }

  function stop() {
    playing = false;
    queue = [];
    index = 0;
    if (speech) speech.cancel();
  }

  function speakVoice(voice) {
    var text = sentence();
    if (!text) {
      status('There is nothing in the sentence box. Type a sentence to compare, or use the one already there.');
      var node = document.getElementById('voice-text');
      if (node) node.focus();
      return false;
    }
    var utterance = new SpeechSynthesisUtterance(text);
    if (voice) {
      utterance.voice = voice;
      if (voice.lang) utterance.lang = voice.lang;
    } else {
      utterance.lang = 'en-US';
    }
    utterance.rate = rate();
    utterance.onend = function () {
      if (!playing) return;
      if (index < queue.length) {
        var next = queue[index];
        index++;
        status('Voice ' + index + ' of ' + queue.length + ': ' + next.name + '.');
        speakVoice(next);
      } else {
        playing = false;
        status('Finished. That was every voice in the list.');
      }
    };
    utterance.onerror = function () {
      if (!playing) return;
      if (index < queue.length) {
        var next = queue[index];
        index++;
        status('Voice ' + index + ' of ' + queue.length + ': ' + next.name + '.');
        speakVoice(next);
      } else {
        playing = false;
        status('Finished. One of the voices would not speak.');
      }
    };
    speech.speak(utterance);
    return true;
  }

  function render() {
    var list = document.getElementById('voice-list');
    var count = document.getElementById('voice-count');
    if (!list) return;
    var voices = sortedVoices();
    list.textContent = '';

    if (!speech) {
      if (count) count.textContent = 'This browser has no speech engine.';
      return;
    }
    if (!voices.length) {
      if (count) count.textContent = 'No voices yet.';
      var note = document.createElement('li');
      note.textContent = 'This browser has not listed any voices yet. Some phones take a moment, so wait a second and choose List the voices again.';
      list.appendChild(note);
      return;
    }

    voices.forEach(function (voice) {
      var li = document.createElement('li');
      var name = document.createElement('p');
      name.className = 'voice-name';
      name.textContent = voice.name || 'Unnamed voice';
      li.appendChild(name);

      var meta = document.createElement('p');
      meta.className = 'meta';
      var bits = [];
      if (voice.lang) bits.push(voice.lang);
      bits.push(voice.localService ? 'on this phone' : 'from the internet');
      if (voice.default) bits.push('the browser default');
      meta.textContent = bits.join(', ');
      li.appendChild(meta);

      var button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Play in ' + (voice.name || 'this voice');
      button.addEventListener('click', function () {
        stop();
        playing = true;
        queue = [voice];
        index = 1;
        if (speakVoice(voice)) {
          status('Playing in ' + (voice.name || 'this voice') + '.');
        } else {
          playing = false;
        }
      });
      li.appendChild(button);
      list.appendChild(li);
    });

    if (count) {
      count.textContent = plural(voices.length, 'voice') + ' listed below, each with its own button.';
    }
  }

  function setup() {
    var listButton = document.getElementById('voice-list-button');
    var allButton = document.getElementById('voice-all');
    var stopButton = document.getElementById('voice-stop');
    var textNode = document.getElementById('voice-text');
    if (!listButton) return;

    if (!speech) {
      listButton.disabled = true;
      if (allButton) allButton.disabled = true;
      status('This browser has no speech engine, so there are no voices to compare.');
      return;
    }

    listButton.addEventListener('click', function () {
      var voices = sortedVoices();
      render();
      if (voices.length) {
        status(plural(voices.length, 'voice') + ' found. Each one has a button in the list below. The first is '
          + (voices[0].name || 'an unnamed voice') + '.');
      }
    });

    if (allButton) {
      allButton.addEventListener('click', function () {
        if (!sentence()) {
          status('There is nothing in the sentence box. Type a sentence to compare, or use the one already there.');
          if (textNode) textNode.focus();
          return;
        }
        var voices = sortedVoices();
        if (!voices.length) {
          status('No voices are listed yet. Choose List the voices first.');
          return;
        }
        stop();
        queue = voices;
        index = 1;
        playing = true;
        status('Playing the sentence in all ' + plural(voices.length, 'voice') + '. First is '
          + (voices[0].name || 'an unnamed voice') + '.');
        speakVoice(voices[0]);
      });
    }

    if (stopButton) {
      stopButton.addEventListener('click', function () {
        stop();
        status('Stopped.');
      });
    }

    if (typeof speech.addEventListener === 'function') {
      speech.addEventListener('voiceschanged', function () {
        var count = document.getElementById('voice-count');
        if (count && !document.getElementById('voice-list').children.length) {
          count.textContent = plural(sortedVoices().length, 'voice') + ' ready. Choose List the voices.';
        }
      });
    }

    render();
  }

  api.onReady(setup);
}());
