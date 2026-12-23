/* Blind Tech Hub: read the text in a photo.
   The picture is read on the phone by tesseract.js, which is kept in this
   site's own lib/tesseract folder and downloaded the first time someone
   reads a photo. Nothing is uploaded and no key is needed. English is what
   the model in that folder knows.
   The shared helpers come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var status = api.status;
  var speech = api.speech;

  var READER = 'lib/tesseract/tesseract.min.js';
  var worker = null;
  var busy = false;
  var previewUrl = null;

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function words(text) {
    var found = String(text).trim().match(/\S+/g);
    return found ? found.length : 0;
  }

  function loadReader() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = READER;
      script.onload = function () {
        if (!window.Tesseract) { reject(new Error('the reader did not start')); return; }
        resolve(window.Tesseract);
      };
      script.onerror = function () { reject(new Error('the reader could not be downloaded')); };
      document.head.appendChild(script);
    });
  }

  function setup() {
    var picker = document.getElementById('photo-file');
    var picture = document.getElementById('photo-preview');
    var read = document.getElementById('photo-read');
    var out = document.getElementById('photo-out');
    var copy = document.getElementById('photo-copy');
    var speak = document.getElementById('photo-speak');
    var stop = document.getElementById('photo-stop');
    if (!picker || !read || !out) return;

    picker.addEventListener('change', function () {
      var file = picker.files && picker.files[0];
      if (!file) return;
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(file);
      if (picture) {
        picture.src = previewUrl;
        picture.hidden = false;
      }
      out.value = '';
      status('Chosen ' + file.name + '. Nothing has been read yet. Choose Read the text in the photo when you are ready, and the first time it will download about 6 megabytes from this site.');
    });

    read.addEventListener('click', function () {
      var file = picker.files && picker.files[0];
      if (!file) {
        status('Choose a photo first.');
        picker.focus();
        return;
      }
      if (busy) {
        status('Still reading the last photo. Wait for it to finish.');
        return;
      }
      busy = true;
      read.disabled = true;
      status('Reading the photo. The first one downloads about 6 megabytes from this site, so give it a minute; after that it is kept on the phone.');
      var said = 0;

      loadReader()
        .then(function (Tesseract) {
          return Tesseract.createWorker('eng', 1, {
            workerPath: 'lib/tesseract/worker.min.js',
            corePath: 'lib/tesseract/tesseract-core-simd-lstm.wasm.js',
            langPath: 'lib/tesseract',
            workerBlobURL: false,
            logger: function (message) {
              if (!message || typeof message.progress !== 'number') return;
              var share = Math.round(message.progress * 100);
              if (message.status === 'recognizing text' && share >= said + 33) {
                said = share - (share % 33);
                status('Reading the photo: about ' + share + ' per cent.');
              }
            }
          });
        })
        .then(function (created) {
          worker = created;
          status('The reader is ready. Working out the words now.');
          return worker.recognize(file);
        })
        .then(function (result) {
          var text = (result && result.data && result.data.text ? result.data.text : '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
          out.value = text;
          var count = words(text);
          if (!count) {
            status('No words came out of that photo. It may be too dark, too small, or not English. Try a sharper photo, closer to the page.');
          } else {
            status('Read ' + plural(count, 'word') + ' from the photo. The text is in the box below.');
            out.focus();
          }
        })
        .catch(function (error) {
          status('That photo could not be read, because ' + error.message + '. The first photo needs a connection to download the reader, and a browser without WebAssembly SIMD cannot run it at all.');
        })
        .then(function () {
          busy = false;
          read.disabled = false;
        });
    });

    if (copy) {
      copy.addEventListener('click', function () {
        if (!out.value) {
          status('There is no text to copy yet. Choose a photo and read it first.');
          return;
        }
        function fallback() {
          out.focus();
          out.select();
          status('The text is selected. Press your copy shortcut now.');
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(out.value).then(function () {
            status('The text is copied to the clipboard.');
          }).catch(fallback);
        } else {
          fallback();
        }
      });
    }

    if (speak && speech) {
      speak.addEventListener('click', function () {
        if (!out.value) {
          status('There is no text to read yet. Choose a photo and read it first.');
          return;
        }
        speech.cancel();
        var utterance = new SpeechSynthesisUtterance(out.value);
        utterance.lang = 'en-US';
        utterance.onend = function () { status('Finished reading the text.'); };
        utterance.onerror = function () { status('Reading stopped.'); };
        speech.speak(utterance);
        status('Reading the text aloud.');
      });
      if (stop) {
        stop.addEventListener('click', function () {
          speech.cancel();
          status('Reading stopped.');
        });
      }
    } else if (speak) {
      speak.disabled = true;
    }
  }

  api.onReady(setup);
}());
