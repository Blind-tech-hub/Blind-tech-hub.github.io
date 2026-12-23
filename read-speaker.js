/* Blind Tech Hub: Read Speaker.
   A reader for screen reader users. It speaks with the voice engine already on
   the device, keeps your place in the browser, and can use an online voice with
   Mezab's FileSaathi key. Loaded only by read-speaker.html. */
(function () {
  'use strict';

  var TTS_SERVER = 'https://filesaathi-bot.vercel.app';
  var MAX_ONLINE = 5000;
  var MAX_PIECE = 900;

  var ABBREVIATIONS = ['mr', 'mrs', 'ms', 'dr', 'prof', 'sr', 'jr', 'st', 'vs', 'etc',
    'e.g', 'i.e', 'no', 'fig', 'approx', 'dept', 'govt', 'rs', 'shri'];

  /* ---------- text handling ---------- */

  function splitSentences(input) {
    var out = [];
    if (!input) return out;
    var text = String(input).replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\u00a0/g, ' ');
    var paragraphs = text.split(/\n\s*\n/);
    for (var p = 0; p < paragraphs.length; p += 1) {
      if (!paragraphs[p].trim()) continue;
      var lines = paragraphs[p].split('\n');
      for (var l = 0; l < lines.length; l += 1) {
        addSentences(out, lines[l].trim(), p);
      }
    }
    return out;
  }

  function addSentences(out, line, paragraph) {
    if (!line) return;
    var start = 0;
    var i = 0;
    while (i < line.length) {
      var c = line.charAt(i);
      if (c !== '.' && c !== '!' && c !== '?' && c !== '\u0964' && c !== '\u2026') { i += 1; continue; }
      var end = i + 1;
      while (end < line.length && '"\'\u2019\u201d)]!'.indexOf(line.charAt(end)) !== -1) { end += 1; }
      var atEnd = end >= line.length;
      var spaceAfter = !atEnd && /\s/.test(line.charAt(end));
      if (!atEnd && !spaceAfter) { i += 1; continue; }
      if (c === '.' && looksLikeAbbreviation(line, i)) { i += 1; continue; }
      addPiece(out, line.slice(start, end).trim(), paragraph);
      start = end;
      i = end;
    }
    if (start < line.length) addPiece(out, line.slice(start).trim(), paragraph);
  }

  function looksLikeAbbreviation(line, dot) {
    var begin = dot;
    while (begin > 0 && !/\s/.test(line.charAt(begin - 1))) begin -= 1;
    var word = line.slice(begin, dot).toLowerCase();
    if (!word) return false;
    if (word.length === 1 && /[a-z]/.test(word)) return true;
    for (var i = 0; i < ABBREVIATIONS.length; i += 1) {
      if (word === ABBREVIATIONS[i] || word.slice(-(ABBREVIATIONS[i].length + 1)) === '.' + ABBREVIATIONS[i]) return true;
    }
    return /\d$/.test(word) && dot + 1 < line.length && /\d/.test(line.charAt(dot + 1));
  }

  function addPiece(out, piece, paragraph) {
    if (!piece) return;
    if (piece.length <= MAX_PIECE) { out.push({ text: piece, paragraph: paragraph }); return; }
    var start = 0;
    while (start < piece.length) {
      var end = Math.min(piece.length, start + MAX_PIECE);
      if (end < piece.length) {
        var space = piece.lastIndexOf(' ', end);
        if (space > start + 100) end = space;
      }
      out.push({ text: piece.slice(start, end).trim(), paragraph: paragraph });
      start = end;
    }
  }

  function htmlToText(html) {
    if (!html) return '';
    var text = String(html)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(br|\/p|\/div|\/h[1-6]|\/tr|\/section|\/article|\/blockquote)[^>]*>/gi, '\n')
      .replace(/<li[^>]*>/gi, '\n- ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&mdash;|&ndash;/g, ' - ')
      .replace(/&hellip;/g, '...')
      .replace(/&#(\d+);/g, function (whole, number) {
        try { return String.fromCodePoint(parseInt(number, 10)); } catch (e) { return whole; }
      });
    return text.split('\n').map(function (line) { return line.replace(/[ \t]+/g, ' ').trim(); })
      .join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  window.BTH_RS = { splitSentences: splitSentences, htmlToText: htmlToText };

  /* ---------- the reader ---------- */

  var el = {};
  var state = {
    sentences: [],
    index: 0,
    playing: false,
    online: false,
    rate: 1,
    pitch: 1,
    voiceURI: '',
    sleepUntil: 0,
    generation: 0,
    audio: null,
    audioURL: ''
  };

  function byId(id) { return document.getElementById(id); }

  function read(key, fallback) {
    try { var v = window.localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) {}
  }

  function say(message) {
    if (el.say) el.say.textContent = message;
  }

  function progressText() {
    var total = state.sentences.length;
    if (!total) return 'Nothing read yet.';
    if (state.online && state.audio) {
      var duration = state.audio.duration;
      if (!duration || !isFinite(duration)) return 'Online voice: ' + Math.round(state.audio.currentTime) + ' seconds played.';
      return 'Online voice: ' + Math.round(100 * state.audio.currentTime / duration) + ' per cent played.';
    }
    var shown = Math.min(total, state.index + 1);
    return 'Sentence ' + shown + ' of ' + total + ', ' + Math.round(100 * shown / total) + ' per cent.';
  }

  function showProgress() {
    if (el.progress) el.progress.textContent = progressText();
  }

  function savePlace() {
    if (!el.text) return;
    write('bth-rs-text', el.text.value);
    write('bth-rs-index', String(state.index));
  }

  function loadText(text, message) {
    stopReading(true);
    el.text.value = text;
    state.sentences = splitSentences(text);
    state.index = 0;
    savePlace();
    showProgress();
    say(message || ('Text ready. ' + progressText()));
  }

  /* ---------- device voices ---------- */

  function speechAvailable() {
    return typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  }

  function voices() {
    if (!speechAvailable()) return [];
    try { return window.speechSynthesis.getVoices() || []; } catch (e) { return []; }
  }

  function fillVoices() {
    if (!el.voice) return;
    var list = voices();
    var online = [
      { id: 'online:en-IN-PrabhatNeural', label: 'Online: English, India, male, Prabhat' },
      { id: 'online:en-IN-NeerjaNeural', label: 'Online: English, India, female, Neerja' },
      { id: 'online:en-GB-RyanNeural', label: 'Online: English, Britain, male, Ryan' },
      { id: 'online:en-US-AriaNeural', label: 'Online: English, America, female, Aria' },
      { id: 'online:hi-IN-MadhurNeural', label: 'Online: Hindi, male, Madhur' }
    ];
    var chosen = state.voiceURI || read('bth-rs-voice', '');
    el.voice.innerHTML = '';
    var group = document.createElement('optgroup');
    group.label = 'Voices on this device';
    if (!list.length) {
      var none = document.createElement('option');
      none.value = '';
      none.textContent = speechAvailable() ? 'No device voices are loaded yet' : 'This browser has no speech engine';
      group.appendChild(none);
    }
    list.forEach(function (voice) {
      var option = document.createElement('option');
      option.value = voice.voiceURI;
      option.textContent = voice.name + (voice.lang ? ' (' + voice.lang + ')' : '') + (voice.default ? ', the device default' : '');
      group.appendChild(option);
    });
    el.voice.appendChild(group);

    var onlineGroup = document.createElement('optgroup');
    onlineGroup.label = 'Online voices, need the FileSaathi key';
    online.forEach(function (voice) {
      var option = document.createElement('option');
      option.value = voice.id;
      option.textContent = voice.label;
      onlineGroup.appendChild(option);
    });
    el.voice.appendChild(onlineGroup);

    if (chosen) {
      var exists = Array.prototype.some.call(el.voice.options, function (option) { return option.value === chosen; });
      if (exists) el.voice.value = chosen;
    }
    if (!el.voice.value && list.length) {
      var preferred = list.filter(function (v) { return v.default; })[0] || list[0];
      el.voice.value = preferred.voiceURI;
    }
    applyVoice();
  }

  function applyVoice() {
    var value = el.voice ? el.voice.value : '';
    state.voiceURI = value;
    state.online = value.indexOf('online:') === 0;
    write('bth-rs-voice', value);
  }

  function chosenVoice() {
    if (!speechAvailable() || !state.voiceURI || state.online) return null;
    var list = voices();
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].voiceURI === state.voiceURI) return list[i];
    }
    return null;
  }

  /* ---------- reading ---------- */

  function speakFrom(index) {
    if (!speechAvailable()) {
      say('This browser has no speech engine, so it cannot read aloud. Try Chrome on Android, or a computer browser.');
      return;
    }
    if (!state.sentences.length) {
      say('There is no text to read yet. Type or paste some, or open a file or a link.');
      return;
    }
    state.index = Math.max(0, Math.min(state.sentences.length - 1, index));
    state.playing = true;
    state.generation += 1;
    var generation = state.generation;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    speakOne(generation);
    say('Reading. ' + progressText());
  }

  function speakOne(generation) {
    if (generation !== state.generation || !state.playing) return;
    if (state.index >= state.sentences.length) {
      state.playing = false;
      state.index = 0;
      savePlace();
      showProgress();
      say('Finished reading. Back at the start.');
      return;
    }
    var sentence = state.sentences[state.index];
    var utterance = new window.SpeechSynthesisUtterance(sentence.text);
    var voice = chosenVoice();
    if (voice) utterance.voice = voice;
    utterance.rate = Math.max(0.1, Math.min(10, state.rate));
    utterance.pitch = Math.max(0, Math.min(2, state.pitch));
    utterance.onend = function () {
      if (generation !== state.generation || !state.playing) return;
      state.index += 1;
      savePlace();
      showProgress();
      if (state.sleepUntil && Date.now() >= state.sleepUntil) { sleepDone(); return; }
      speakOne(generation);
    };
    utterance.onerror = function (event) {
      if (generation !== state.generation) return;
      state.playing = false;
      showProgress();
      say('The speech engine stopped' + (event && event.error ? ' (' + event.error + ')' : '')
        + '. Choose Play to carry on from ' + progressText().toLowerCase());
    };
    showProgress();
    // Chrome drops an utterance spoken in the same tick as cancel(), so wait a moment.
    window.setTimeout(function () {
      if (generation !== state.generation || !state.playing) return;
      try { window.speechSynthesis.speak(utterance); } catch (e) {
        say('The speech engine would not start. Choose Play again.');
      }
    }, 60);
  }

  function pauseReading() {
    if (state.online) {
      if (state.audio && !state.audio.paused) { state.audio.pause(); state.playing = false; say('Paused.'); }
      return;
    }
    if (!state.playing) { say('It is not reading. Choose Play.'); return; }
    state.playing = false;
    state.generation += 1;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    savePlace();
    say('Paused at ' + progressText().toLowerCase() + ' Choose Resume to carry on.');
  }

  function resumeReading() {
    if (state.online) {
      if (state.audio) { state.audio.play(); state.playing = true; say('Reading again.'); }
      else { play(); }
      return;
    }
    if (!state.sentences.length) { say('There is no text to read yet.'); return; }
    speakFrom(state.index);
  }

  function stopReading(quiet) {
    state.playing = false;
    state.generation += 1;
    if (state.online && state.audio) {
      try { state.audio.pause(); state.audio.currentTime = 0; } catch (e) {}
    }
    try { if (speechAvailable()) window.speechSynthesis.cancel(); } catch (e) {}
    state.index = 0;
    state.sleepUntil = 0;
    if (el.sleep) { el.sleep.value = '0'; }
    if (el.sleepValue) el.sleepValue.textContent = 'Sleep timer off.';
    savePlace();
    showProgress();
    if (!quiet) say('Stopped, back at the start.');
  }

  function moveTo(index) {
    if (!state.sentences.length) { say('There is no text to read yet.'); return; }
    var target = Math.max(0, Math.min(state.sentences.length - 1, index));
    if (state.online) {
      say('Sentence moves work with the device voices. The online voice reads the whole text as one recording.');
      return;
    }
    state.index = target;
    savePlace();
    if (state.playing) speakFrom(target);
    else { showProgress(); say(progressText()); }
  }

  function nextParagraph() {
    if (!state.sentences.length) { say('There is no text to read yet.'); return; }
    var current = state.sentences[state.index].paragraph;
    for (var i = state.index + 1; i < state.sentences.length; i += 1) {
      if (state.sentences[i].paragraph > current) { moveTo(i); return; }
    }
    moveTo(state.sentences.length - 1);
  }

  function previousParagraph() {
    if (!state.sentences.length) { say('There is no text to read yet.'); return; }
    var current = state.sentences[state.index].paragraph;
    for (var i = state.index - 1; i >= 0; i -= 1) {
      if (state.sentences[i].paragraph < current) {
        var target = i;
        while (target > 0 && state.sentences[target - 1].paragraph === state.sentences[i].paragraph) target -= 1;
        moveTo(target);
        return;
      }
    }
    moveTo(0);
  }

  /* ---------- online voice ---------- */

  function onlineVoiceId() {
    return state.voiceURI.replace('online:', '');
  }

  function play() {
    applyVoice();
    if (state.online) { playOnline(); return; }
    speakFrom(state.index);
  }

  function playOnline() {
    var key = el.key ? el.key.value.trim() : '';
    if (!key) {
      say('The online voices need the FileSaathi key. Put it in the key box above, or choose a device voice. Nothing was sent.');
      return;
    }
    var text = el.text.value.trim();
    if (!text) { say('There is no text to read yet.'); return; }
    if (text.length > MAX_ONLINE) {
      say('The online voice reads up to ' + MAX_ONLINE + ' characters at a time. This text is ' + text.length
        + '. Shorten it, or choose a device voice, which reads any length. Nothing was sent.');
      return;
    }
    say('Asking the voice server for the recording...');
    fetch(TTS_SERVER + '/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key },
      body: JSON.stringify({ text: text, voice: onlineVoiceId() })
    }).then(function (response) {
      var type = response.headers.get('content-type') || '';
      if (response.status === 401) throw new Error('The voice server did not accept the FileSaathi key.');
      if (!response.ok) throw new Error('The voice server answered ' + response.status + '.');
      if (type.indexOf('audio/') === 0) return response.blob();
      return response.text().then(function (body) {
        var data = null;
        try { data = JSON.parse(body); } catch (e) { data = null; }
        if (data && data.audio) {
          var binary = window.atob(data.audio);
          var bytes = new Uint8Array(binary.length);
          for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
          return new Blob([bytes], { type: data.mime || 'audio/wav' });
        }
        throw new Error('The voice server answered, but not with a recording.');
      });
    }).then(function (blob) {
      if (state.audioURL) { try { URL.revokeObjectURL(state.audioURL); } catch (e) {} }
      state.audioURL = URL.createObjectURL(blob);
      var audio = state.audio || new Audio();
      state.audio = audio;
      audio.src = state.audioURL;
      audio.onended = function () { state.playing = false; showProgress(); say('Finished reading.'); };
      audio.ontimeupdate = showProgress;
      audio.play();
      state.playing = true;
      say('Reading with the online voice. ' + Math.round(blob.size / 1024) + ' kilobytes of speech.');
    }).catch(function (error) {
      state.playing = false;
      say('No recording was made. ' + error.message + ' Nothing else was sent.');
    });
  }

  /* ---------- sleep timer ---------- */

  var sleepTimer = null;

  function setSleep(minutes) {
    if (sleepTimer) { window.clearTimeout(sleepTimer); sleepTimer = null; }
    if (!minutes) {
      state.sleepUntil = 0;
      if (el.sleepValue) el.sleepValue.textContent = 'Sleep timer off.';
      say('Sleep timer off.');
      return;
    }
    state.sleepUntil = Date.now() + minutes * 60000;
    if (el.sleepValue) el.sleepValue.textContent = 'Reading will stop in ' + minutes + ' minutes.';
    sleepTimer = window.setTimeout(sleepDone, minutes * 60000);
    say('Reading will stop in ' + minutes + ' minutes.');
  }

  function sleepDone() {
    state.sleepUntil = 0;
    if (sleepTimer) { window.clearTimeout(sleepTimer); sleepTimer = null; }
    pauseReading();
    if (el.sleep) el.sleep.value = '0';
    if (el.sleepValue) el.sleepValue.textContent = 'Sleep timer off.';
    say('Sleep timer finished. Reading is paused where it was.');
  }

  /* ---------- files and links ---------- */

  function openFile(file) {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) { say('That file is larger than 4 megabytes. Try a smaller one.'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var text = String(reader.result || '');
      if (/\.html?$/i.test(file.name) || /<html/i.test(text.slice(0, 500))) text = htmlToText(text);
      if (!text.trim()) { say('That file has no words in it.'); return; }
      loadText(text, 'Opened ' + file.name + '. ' + progressText() + ' Choose Play.');
    };
    reader.onerror = function () { say('That file could not be read.'); };
    reader.readAsText(file);
  }

  function openLink() {
    var address = el.url ? el.url.value.trim() : '';
    if (!address) { say('There is no link to open.'); return; }
    var url = /^https?:\/\//i.test(address) ? address : 'https://' + address;
    say('Fetching the page. Only the link leaves this device.');
    fetch(url, { mode: 'cors', credentials: 'omit', redirect: 'follow' })
      .then(function (response) {
        if (!response.ok) throw new Error('The page answered ' + response.status + '.');
        return response.text();
      })
      .then(function (body) {
        var text = /<html|<body|<p|<div/i.test(body.slice(0, 2000)) ? htmlToText(body) : body;
        if (!text.trim()) throw new Error('That page had no words in it.');
        loadText(text, 'Opened the page. ' + progressText() + ' Choose Play.');
      })
      .catch(function (error) {
        say('That page could not be read from here. ' + error.message
          + ' Many sites do not allow another page to fetch them. Open it in a tab and copy the text instead.');
      });
  }

  /* ---------- wiring ---------- */

  function setup() {
    el.text = byId('rs-text');
    el.progress = byId('rs-progress');
    el.say = byId('rs-say');
    el.voice = byId('rs-voice');
    el.key = byId('rs-key');
    el.rate = byId('rs-rate');
    el.pitch = byId('rs-pitch');
    el.rateValue = byId('rs-rate-value');
    el.pitchValue = byId('rs-pitch-value');
    el.sleep = byId('rs-sleep');
    el.sleepValue = byId('rs-sleep-value');
    el.url = byId('rs-url');
    el.file = byId('rs-file');
    if (!el.text) return;

    var savedText = read('bth-rs-text', '');
    if (savedText) el.text.value = savedText;
    state.sentences = splitSentences(el.text.value);
    state.index = Math.min(state.sentences.length ? state.sentences.length - 1 : 0, parseInt(read('bth-rs-index', '0'), 10) || 0);

    state.rate = parseFloat(read('bth-rs-rate', '1')) || 1;
    state.pitch = parseFloat(read('bth-rs-pitch', '1')) || 1;
    el.rate.value = String(state.rate);
    el.pitch.value = String(state.pitch);
    updateRateLabel();
    updatePitchLabel();
    state.voiceURI = read('bth-rs-voice', '');
    fillVoices();
    showProgress();

    byId('rs-paste').addEventListener('click', function () {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        say('This browser will not let the page read the clipboard. Paste into the text box with a long press instead.');
        return;
      }
      navigator.clipboard.readText().then(function (text) {
        if (!text.trim()) { say('The clipboard has no text in it.'); return; }
        loadText(text, 'Pasted. ' + progressText() + ' Choose Play.');
      }).catch(function () {
        say('The clipboard could not be read. Paste into the text box with a long press instead.');
      });
    });

    byId('rs-clear').addEventListener('click', function () {
      stopReading(true);
      el.text.value = '';
      state.sentences = [];
      state.index = 0;
      savePlace();
      showProgress();
      say('The text is cleared.');
    });

    el.text.addEventListener('input', function () {
      state.sentences = splitSentences(el.text.value);
      if (state.index >= state.sentences.length) state.index = 0;
      savePlace();
      showProgress();
    });

    el.file.addEventListener('change', function () { openFile(el.file.files && el.file.files[0]); });
    byId('rs-open-link').addEventListener('click', openLink);

    byId('rs-play').addEventListener('click', play);
    byId('rs-pause').addEventListener('click', pauseReading);
    byId('rs-resume').addEventListener('click', resumeReading);
    byId('rs-stop').addEventListener('click', function () { stopReading(false); });
    byId('rs-where').addEventListener('click', function () { say(progressText()); });

    byId('rs-prev-sentence').addEventListener('click', function () { moveTo(state.index - 1); });
    byId('rs-next-sentence').addEventListener('click', function () { moveTo(state.index + 1); });
    byId('rs-prev-paragraph').addEventListener('click', previousParagraph);
    byId('rs-next-paragraph').addEventListener('click', nextParagraph);

    el.voice.addEventListener('change', function () {
      applyVoice();
      if (state.online) say('Online voice chosen. It needs the FileSaathi key, and it reads the whole text as one recording.');
      else say('Device voice chosen.');
    });

    el.rate.addEventListener('input', function () {
      state.rate = parseFloat(el.rate.value) || 1;
      write('bth-rs-rate', String(state.rate));
      updateRateLabel();
      if (state.playing && !state.online) speakFrom(state.index);
    });
    el.pitch.addEventListener('input', function () {
      state.pitch = parseFloat(el.pitch.value) || 1;
      write('bth-rs-pitch', String(state.pitch));
      updatePitchLabel();
      if (state.playing && !state.online) speakFrom(state.index);
    });

    el.sleep.addEventListener('change', function () { setSleep(parseInt(el.sleep.value, 10) || 0); });

    if (speechAvailable()) {
      window.speechSynthesis.onvoiceschanged = fillVoices;
      window.setTimeout(fillVoices, 400);
    }

    document.addEventListener('keydown', function (event) {
      var tag = (event.target && event.target.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(tag) || event.ctrlKey || event.altKey || event.metaKey) return;
      var key = event.key.toLowerCase();
      if (key === 'p') { event.preventDefault(); play(); }
      else if (key === ' ' || key === 'spacebar') { event.preventDefault(); if (state.playing) pauseReading(); else resumeReading(); }
      else if (key === 's') { event.preventDefault(); stopReading(false); }
      else if (key === 'n') { event.preventDefault(); moveTo(state.index + 1); }
      else if (key === 'b') { event.preventDefault(); moveTo(state.index - 1); }
      else if (key === 'arrowright') {
        event.preventDefault();
        el.rate.value = String(Math.min(2, Math.round((state.rate + 0.1) * 10) / 10));
        el.rate.dispatchEvent(new Event('input'));
      } else if (key === 'arrowleft') {
        event.preventDefault();
        el.rate.value = String(Math.max(0.5, Math.round((state.rate - 0.1) * 10) / 10));
        el.rate.dispatchEvent(new Event('input'));
      }
    });

    window.addEventListener('beforeunload', savePlace);
    if (savedText && state.sentences.length) {
      say('Your last text is here, at ' + progressText().toLowerCase() + ' Choose Play to carry on.');
    } else {
      say('Ready. Put your text in the box above, then choose Play.');
    }
  }

  function updateRateLabel() {
    var value = state.rate;
    el.rateValue.textContent = value === 1 ? '1 times, normal speed.' : value + ' times.';
  }

  function updatePitchLabel() {
    var value = state.pitch;
    el.pitchValue.textContent = value === 1 ? '1, the voice as it normally sounds.' : String(value) + '.';
  }

  if (window.BTH && window.BTH.onReady) window.BTH.onReady(setup);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
}());
