/* Blind Tech Hub: the text to audio file tool.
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

  var TTS_SERVER = 'https://filesaathi-bot.vercel.app';

  var TTS_VOICES = [
    { id: 'en-IN-PrabhatNeural', label: 'English, India, male: Prabhat' },
    { id: 'en-IN-NeerjaNeural', label: 'English, India, female: Neerja' },
    { id: 'en-GB-RyanNeural', label: 'English, Britain, male: Ryan' },
    { id: 'en-GB-SoniaNeural', label: 'English, Britain, female: Sonia' },
    { id: 'en-US-AndrewNeural', label: 'English, America, male: Andrew' },
    { id: 'en-US-AriaNeural', label: 'English, America, female: Aria' },
    { id: 'en-US-GuyNeural', label: 'English, America, male: Guy' },
    { id: 'en-US-JennyNeural', label: 'English, America, female: Jenny' },
    { id: 'hi-IN-MadhurNeural', label: 'Hindi, male: Madhur' },
    { id: 'hi-IN-SwaraNeural', label: 'Hindi, female: Swara' }
  ];

  function setupTts() {
    var text = document.getElementById('tts-text');
    var pick = document.getElementById('tts-voice');
    var keyBox = document.getElementById('tts-key');
    var make = document.getElementById('tts-make');
    var clear = document.getElementById('tts-clear');
    var ttsStatus = document.getElementById('tts-status');
    var result = document.getElementById('tts-result');
    if (!text || !pick || !make) return;

    function say(line) { ttsStatus.textContent = line; }

    var savedKey = '';
    try { savedKey = window.localStorage.getItem('bth-tts-key') || ''; } catch (err) { savedKey = ''; }
    if (keyBox && savedKey) keyBox.value = savedKey;

    function keyHeaders() {
      var key = keyBox ? keyBox.value.trim() : '';
      if (key) {
        try { window.localStorage.setItem('bth-tts-key', key); } catch (err) {}
        return { 'x-api-key': key };
      }
      return {};
    }

    function fill(list) {
      pick.innerHTML = '';
      list.forEach(function (voice) {
        var option = document.createElement('option');
        option.value = voice.id;
        option.textContent = voice.label;
        pick.appendChild(option);
      });
      if (list.some(function (v) { return v.id === 'en-IN-PrabhatNeural'; })) pick.value = 'en-IN-PrabhatNeural';
    }

    fill(TTS_VOICES);

    // Ask the voice server what it offers. If it does not answer, the list above
    // still works, and making a file will say plainly that the server is not there.
    fetch(TTS_SERVER + '/api/voices', { method: 'GET', headers: keyHeaders() })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        if (!data) return;
        var ids = [];
        if (Array.isArray(data)) ids = data;
        else if (Array.isArray(data.voices)) ids = data.voices;
        else if (data.voices && typeof data.voices === 'object') ids = Object.keys(data.voices);
        ids = ids.map(function (entry) { return typeof entry === 'string' ? entry : entry.id || entry.name || ''; })
          .filter(function (id) { return /Neural$/.test(id); });
        if (!ids.length) return;
        fill(ids.map(function (id) {
          var known = TTS_VOICES.filter(function (v) { return v.id === id; })[0];
          return { id: id, label: known ? known.label : id };
        }));
      })
      .catch(function () {
        say('The voice server did not answer, so the voice list is the one built into this page. Making a file will say whether it is reachable.');
      });

    make.addEventListener('click', function () {
      var words = text.value.trim();
      if (!words) { say('There is no text to speak yet. Nothing was sent.'); return; }
      if (words.length > 5000) { say('That is ' + words.length + ' characters. Shorten it to 5,000 or fewer and try again. Nothing was sent.'); return; }
      result.innerHTML = '';
      say('Sending the text to the voice server to be spoken...');
      make.disabled = true;
      fetch(TTS_SERVER + '/api/tts', {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json' }, keyHeaders()),
        body: JSON.stringify({ text: words, voice: pick.value })
      })
        .then(function (response) {
          var type = response.headers.get('content-type') || '';
          if (!response.ok) {
            if (response.status === 401) {
              var keyError = new Error('needs-key');
              keyError.needsKey = true;
              throw keyError;
            }
            return response.text().then(function (body) {
              var detail = '';
              try { detail = (JSON.parse(body).error || JSON.parse(body).message || ''); } catch (err) { detail = ''; }
              throw new Error('The voice server answered ' + response.status + (detail ? ': ' + detail : '') + '.');
            });
          }
          if (type.indexOf('audio/') === 0) return response.blob();
          return response.text().then(function (body) {
            var data = null;
            try { data = JSON.parse(body); } catch (err) { data = null; }
            if (data && data.audio) {
              var binary = atob(data.audio);
              var bytes = new Uint8Array(binary.length);
              for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
              return new Blob([bytes], { type: data.mime || 'audio/wav' });
            }
            if (data && (data.url || data.audio_url)) {
              return fetch(data.url || data.audio_url).then(function (r) {
                if (!r.ok) throw new Error('The voice server gave a file address that does not answer.');
                return r.blob();
              });
            }
            throw new Error('The voice server answered, but not with an audio file.');
          });
        })
        .then(function (blob) {
          var url = URL.createObjectURL(blob);
          var audio = document.createElement('audio');
          audio.controls = true;
          audio.src = url;
          audio.setAttribute('aria-label', 'The audio file you made');
          var line = document.createElement('p');
          line.className = 'meta';
          line.textContent = 'Your audio is ready: ' + Math.round(blob.size / 1024) + ' KB. Play it below, or save it to your phone.';
          var link = document.createElement('a');
          link.href = url;
          link.download = 'speech.wav';
          link.className = 'button';
          link.textContent = 'Save the audio file';
          var actions = document.createElement('p');
          actions.className = 'actions';
          actions.appendChild(link);
          result.appendChild(line);
          result.appendChild(audio);
          result.appendChild(actions);
          say('The audio file is ready. Play it above, or choose Save the audio file.');
        })
        .catch(function (err) {
          if (err && err.needsKey) {
            say('No file was made. The voice server wants his FileSaathi key: paste it in the FileSaathi key box above and choose Make the audio file again. Nothing else was sent anywhere.');
            return;
          }
          if (err && /answered/.test(err.message)) {
            say('No file was made. ' + err.message + ' Nothing was saved.');
            return;
          }
          say('No file was made. The voice server could not be reached from this page, so the text was not spoken. It may be down, or the browser may have blocked the request. Nothing was lost: your text is still in the box.');
        })
        .then(function () { make.disabled = false; });
    });

    if (clear) {
      clear.addEventListener('click', function () {
        text.value = '';
        result.innerHTML = '';
        say('Cleared.');
      });
    }
  }

  api.onReady(setupTts);
}());
