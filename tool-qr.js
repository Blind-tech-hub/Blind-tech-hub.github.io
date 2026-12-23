/* Blind Tech Hub: the QR code tool.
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

  function setupQr() {
    var text = document.getElementById('qr-text');
    var make = document.getElementById('qr-make');
    var clear = document.getElementById('qr-clear');
    var canvas = document.getElementById('qr-canvas');
    var download = document.getElementById('qr-download');
    var qrStatus = document.getElementById('qr-status');
    var contents = document.getElementById('qr-contents');
    if (!text || !make || !canvas) return;

    function say(line) { qrStatus.textContent = line; }

    function hideCode() {
      canvas.hidden = true;
      if (download) download.hidden = true;
      if (contents) contents.textContent = '';
    }

    make.addEventListener('click', function () {
      var value = text.value.trim();
      if (!value) { say('There is no text to put in a code yet. Nothing was made.'); hideCode(); return; }
      if (!window.BTHQR) { say('The QR code maker did not load, so no code was made. Reload the page and try again.'); return; }
      var result = window.BTHQR.encode(value);
      if (!result.ok) { say(result.message); hideCode(); return; }
      var total = result.size + 8;
      var pixel = Math.max(4, Math.min(14, Math.floor(720 / total)));
      window.BTHQR.draw(canvas, result, pixel);
      canvas.hidden = false;
      canvas.setAttribute('aria-label', 'QR code holding: ' + (value.length > 120 ? value.slice(0, 120) + ' and more' : value));
      if (contents) contents.textContent = 'The code holds: ' + value;
      if (download) {
        try {
          download.href = canvas.toDataURL('image/png');
          download.download = 'qr-code.png';
          download.hidden = false;
        } catch (err) {
          download.hidden = true;
        }
      }
      say('The QR code is ready: ' + result.bytes + ' bytes, ' + result.size + ' squares across. It holds the text written above it. Nothing was sent anywhere.');
    });

    if (clear) {
      clear.addEventListener('click', function () {
        text.value = '';
        hideCode();
        say('Cleared.');
      });
    }
  }

  api.onReady(setupQr);
}());
