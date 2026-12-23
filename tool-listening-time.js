/* Blind Tech Hub: how long will this take to listen to.
   Speaks a sample of the text on this phone, measures how long the phone
   really took, and works out the whole text from that. Guessing from a
   words a minute figure is unreliable, so this measures instead.
   The shared helpers (status, read, write, doc, speech) come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var status = api.status;
  var speech = api.speech;

  var SAMPLE_WORDS = 100;

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function duration(seconds) {
    var total = Math.max(0, Math.round(seconds));
    var minutes = Math.floor(total / 60);
    var rest = total % 60;
    if (!minutes) return plural(rest, 'second');
    if (!rest) return plural(minutes, 'minute');
    return plural(minutes, 'minute') + ' and ' + plural(rest, 'second');
  }

  function words(text) {
    var found = String(text).trim().match(/\S+/g);
    return found ? found.length : 0;
  }

  function sampleOf(text) {
    var found = String(text).trim().match(/\S+/g);
    if (!found) return '';
    var take = Math.min(SAMPLE_WORDS, Math.max(10, Math.round(found.length * 0.25)));
    if (take >= found.length) return found.join(' ');
    return found.slice(0, take).join(' ');
  }

  function setValue(id, text) {
    var node = document.getElementById(id);
    if (node) node.textContent = text;
  }

  function rate() {
    var slider = document.getElementById('time-rate');
    var value = slider ? Number(slider.value) : 1;
    if (!value || value < 0.5 || value > 2) value = 1;
    return value;
  }

  function setup() {
    var text = document.getElementById('time-text');
    var go = document.getElementById('time-go');
    var stopButton = document.getElementById('time-stop');
    var total = document.getElementById('time-total');
    if (!text || !go) return;

    if (!speech && go) go.disabled = true;

    if (go && speech) {
      go.addEventListener('click', function () {
        var whole = text.value;
        var count = words(whole);
        if (!count) {
          status('There is no text to time. Paste or type some text first.');
          text.focus();
          return;
        }
        var sample = sampleOf(whole);
        var sampleCount = words(sample);
        speech.cancel();
        var utterance = new SpeechSynthesisUtterance(sample);
        utterance.lang = 'en-US';
        utterance.rate = rate();
        var started = 0;

        setValue('time-words', plural(count, 'word'));
        setValue('time-sample', plural(sampleCount, 'word'));
        setValue('time-sampletime', 'timing it now');
        setValue('time-speed', 'not measured yet');
        if (total) total.textContent = 'Timing a sample now.';
        status('Timing ' + plural(sampleCount, 'word') + ' of your text at this speed. Listen, then the answer follows.');

        utterance.onstart = function () {
          started = (window.performance && window.performance.now) ? window.performance.now() : Date.now();
        };
        utterance.onend = function () {
          var now = (window.performance && window.performance.now) ? window.performance.now() : Date.now();
          var seconds = started ? (now - started) / 1000 : 0;
          if (seconds < 0.4) {
            setValue('time-sampletime', 'the phone did not report a time');
            setValue('time-speed', 'not measured');
            if (total) total.textContent = 'The phone finished the sample too quickly to time it. Try a slower speed, or more text.';
            status('This phone did not give a usable time for the sample, so there is nothing to work out. Try a slower speed, or a longer text.');
            return;
          }
          var wordsPerMinute = Math.round(sampleCount / (seconds / 60));
          var wholeSeconds = (count / wordsPerMinute) * 60;
          setValue('time-sampletime', duration(seconds));
          setValue('time-speed', plural(wordsPerMinute, 'word') + ' a minute');
          if (total) total.textContent = duration(wholeSeconds);
          status('At this speed your phone said ' + plural(sampleCount, 'word') + ' in ' + duration(seconds)
            + ', which is ' + plural(wordsPerMinute, 'word') + ' a minute. '
            + 'The whole text should take about ' + duration(wholeSeconds) + '.');
        };
        utterance.onerror = function () {
          setValue('time-sampletime', 'the sample would not play');
          if (total) total.textContent = 'The sample would not play, so there is nothing to measure yet.';
          status('The sample would not play. Check that your phone has a speech engine and its sound is on.');
        };
        speech.speak(utterance);
      });
    }

    if (stopButton && speech) {
      stopButton.addEventListener('click', function () {
        speech.cancel();
        status('Stopped. Nothing was measured.');
      });
    }
  }

  api.onReady(setup);
}());
