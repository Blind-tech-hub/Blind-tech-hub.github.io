/* Blind Tech Hub: read the text out of a PDF.
   The PDF is opened on the phone with pdf.js, a free reader that the page
   downloads once from a public library host and keeps. Nothing is uploaded
   and no key is needed. A PDF that is a picture of a page has no text in it,
   and the page says so rather than pretending.
   The shared helpers come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var status = api.status;
  var speech = api.speech;

  /* pdf.js 3.11.174, Apache 2.0, kept in this site's own lib/pdfjs folder so
     nothing is fetched from anyone else's server. */
  var READER = 'lib/pdfjs/pdf.min.js';
  var WORKER = 'lib/pdfjs/pdf.worker.min.js';

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function loadReader() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = READER;
      script.onload = function () {
        if (!window.pdfjsLib) { reject(new Error('the reader did not start')); return; }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER;
        resolve(window.pdfjsLib);
      };
      script.onerror = function () { reject(new Error('the reader could not be downloaded')); };
      document.head.appendChild(script);
    });
  }

  function words(text) {
    var found = String(text).trim().match(/\S+/g);
    return found ? found.length : 0;
  }

  function setValue(id, text) {
    var node = document.getElementById(id);
    if (node) node.textContent = text;
  }

  function setup() {
    var picker = document.getElementById('pdf-file');
    var out = document.getElementById('pdf-out');
    var copy = document.getElementById('pdf-copy');
    var speak = document.getElementById('pdf-speak');
    var stop = document.getElementById('pdf-stop');
    if (!picker || !out) return;

    picker.addEventListener('change', function () {
      var file = picker.files && picker.files[0];
      if (!file) return;
      out.value = '';
      setValue('pdf-pages', 'Reading it now');
      setValue('pdf-words', 'Reading it now');
      status('Opening ' + file.name + ' on this phone. The first PDF takes a moment, because the reader is downloaded once.');

      loadReader()
        .then(function (lib) {
          return file.arrayBuffer().then(function (data) {
            return lib.getDocument({ data: new Uint8Array(data), isEvalSupported: false }).promise;
          });
        })
        .then(function (pdf) {
          var pieces = [];
          var empty = [];
          var step = function (number) {
            if (number > pdf.numPages) {
              return Promise.resolve({ pages: pieces, empty: empty, count: pdf.numPages });
            }
            return pdf.getPage(number).then(function (page) {
              return page.getTextContent().then(function (content) {
                var text = content.items.map(function (item) { return item.str; }).join(' ');
                text = text.replace(/\s+/g, ' ').trim();
                if (!text) empty.push(number);
                pieces.push('Page ' + number + '\n' + (text || 'This page has no text in it.'));
                status('Read page ' + number + ' of ' + pdf.numPages + '.');
                return step(number + 1);
              });
            });
          };
          return step(1);
        })
        .then(function (result) {
          var text = result.pages.join('\n\n');
          out.value = text;
          var count = words(result.pages.join(' '));
          setValue('pdf-pages', plural(result.count, 'page'));
          setValue('pdf-words', plural(count, 'word'));
          if (!count) {
            status('That PDF has no text in it. It is probably a picture of pages rather than text, which needs a different kind of reader: nothing on this site can read a photo of a page.');
            return;
          }
          var warning = result.empty.length
            ? ' ' + plural(result.empty.length, 'page') + ' had no text in it, which usually means ' + (result.empty.length === 1 ? 'it is' : 'they are') + ' a picture of a page.'
            : '';
          status('Read ' + plural(result.count, 'page') + ', ' + plural(count, 'word') + '. The text is in the box below, page by page.' + warning);
          out.focus();
        })
        .catch(function (error) {
          setValue('pdf-pages', 'Nothing read');
          setValue('pdf-words', 'Nothing read');
          status('That PDF could not be read, because ' + error.message + '. If the phone has no connection the reader cannot be downloaded the first time; a file that is not really a PDF will also fail.');
        });
    });

    if (copy) {
      copy.addEventListener('click', function () {
        if (!out.value) {
          status('There is no text to copy yet. Choose a PDF first.');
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
          status('There is no text to read yet. Choose a PDF first.');
          return;
        }
        speech.cancel();
        var utterance = new SpeechSynthesisUtterance(out.value.replace(/^Page \d+$/gm, ''));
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
