/* Blind Tech Hub: the colour reader.
   Loaded only by its own page. Colours are worked out in this browser, and a
   photo is read in this browser too: nothing is uploaded. */
(function () {
  'use strict';

  var api = window.BTH || {};

  var NAMES = [
    ['black', '#000000'], ['very dark grey', '#1a1a1a'], ['dark grey', '#404040'],
    ['grey', '#808080'], ['light grey', '#c0c0c0'], ['near white', '#f2f2f2'], ['white', '#ffffff'],
    ['dark red', '#8b0000'], ['red', '#d32f2f'], ['bright red', '#ff2a2a'], ['salmon', '#fa8072'],
    ['dark orange', '#b35c00'], ['orange', '#f57c00'], ['light orange', '#ffb74d'],
    ['dark yellow', '#8a6d00'], ['yellow', '#ffeb3b'], ['pale yellow', '#fff9c4'],
    ['olive', '#808000'], ['dark green', '#1b5e20'], ['green', '#2e7d32'],
    ['light green', '#8bc34a'], ['lime', '#c6ff00'], ['teal', '#00897b'],
    ['turquoise', '#40e0d0'], ['dark blue', '#0d2b6b'], ['blue', '#1558b0'],
    ['bright blue', '#1e90ff'], ['sky blue', '#87ceeb'], ['navy', '#0a1a3c'],
    ['dark purple', '#4a148c'], ['purple', '#7b1fa2'], ['violet', '#b39ddb'],
    ['magenta', '#d500f9'], ['pink', '#f06292'], ['light pink', '#f8bbd0'],
    ['brown', '#795548'], ['dark brown', '#4e342e'], ['tan', '#d2b48c'],
    ['beige', '#f5f5dc'], ['gold', '#d4af37'], ['silver', '#bdbdbd']
  ];

  function parseHex(text) {
    var value = String(text || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(value)) {
      value = value.charAt(0) + value.charAt(0) + value.charAt(1) + value.charAt(1) + value.charAt(2) + value.charAt(2);
    }
    if (!/^[0-9a-f]{6}$/i.test(value)) return null;
    return {
      r: parseInt(value.slice(0, 2), 16),
      g: parseInt(value.slice(2, 4), 16),
      b: parseInt(value.slice(4, 6), 16)
    };
  }

  function hexOf(rgb) {
    function part(n) { var s = Math.max(0, Math.min(255, Math.round(n))).toString(16); return s.length === 1 ? '0' + s : s; }
    return '#' + part(rgb.r) + part(rgb.g) + part(rgb.b);
  }

  function nearestName(rgb) {
    var best = null;
    var bestScore = Infinity;
    NAMES.forEach(function (entry) {
      var other = parseHex(entry[1]);
      var dr = rgb.r - other.r;
      var dg = rgb.g - other.g;
      var db = rgb.b - other.b;
      /* Weighted so the eye's own sensitivity counts: green matters most. */
      var score = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
      if (score < bestScore) { bestScore = score; best = entry[0]; }
    });
    return best;
  }

  function luminance(rgb) {
    function channel(value) {
      var v = value / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
  }

  function contrast(a, b) {
    var la = luminance(a);
    var lb = luminance(b);
    var light = Math.max(la, lb);
    var dark = Math.min(la, lb);
    return (light + 0.05) / (dark + 0.05);
  }

  function describe(rgb) {
    var name = nearestName(rgb);
    var hex = hexOf(rgb);
    var black = { r: 0, g: 0, b: 0 };
    var white = { r: 255, g: 255, b: 255 };
    var withBlack = contrast(rgb, black);
    var withWhite = contrast(rgb, white);
    var better = withBlack >= withWhite ? 'black' : 'white';
    var betterRatio = Math.max(withBlack, withWhite).toFixed(1);
    var worseRatio = Math.min(withBlack, withWhite).toFixed(1);
    var bright = luminance(rgb);
    var lightOrDark = bright > 0.4 ? 'a light colour' : (bright > 0.12 ? 'a medium colour' : 'a dark colour');
    return 'This is ' + name + ', ' + lightOrDark + '. The code is ' + hex +
      '. Red ' + rgb.r + ', green ' + rgb.g + ', blue ' + rgb.b +
      '. ' + better.charAt(0).toUpperCase() + better.slice(1) + ' text on it has a contrast of ' +
      betterRatio + ' to 1, and ' + (better === 'black' ? 'white' : 'black') + ' text ' + worseRatio +
      ' to 1, so ' + better + ' text is the easier one to read.';
  }

  function setup() {
    var picker = document.getElementById('colour-pick');
    var code = document.getElementById('colour-code');
    var readCode = document.getElementById('colour-read-code');
    var codeStatus = document.getElementById('colour-code-status');
    var codeResult = document.getElementById('colour-code-result');

    var file = document.getElementById('colour-file');
    var image = document.getElementById('colour-image');
    var x = document.getElementById('colour-x');
    var y = document.getElementById('colour-y');
    var readPhoto = document.getElementById('colour-read-photo');
    var photoStatus = document.getElementById('colour-photo-status');
    var photoResult = document.getElementById('colour-photo-result');
    if (!readCode || !picker) return;

    var canvas = document.createElement('canvas');
    var loaded = false;

    function sayCode(line) { if (codeStatus) codeStatus.textContent = line; }
    function sayPhoto(line) { if (photoStatus) photoStatus.textContent = line; }

    function readTheCode() {
      var rgb = parseHex(code && code.value ? code.value : picker.value);
      if (!rgb) { sayCode('That is not a colour code. Write six letters or numbers after a hash, such as #1558b0, or three, such as #08f.'); return; }
      var sentence = describe(rgb);
      if (codeResult) codeResult.textContent = sentence;
      sayCode(sentence);
    }

    readCode.addEventListener('click', readTheCode);
    if (picker) picker.addEventListener('change', function () {
      if (code) code.value = picker.value;
      readTheCode();
    });

    if (file) file.addEventListener('change', function () {
      var chosen = file.files && file.files[0];
      loaded = false;
      if (!chosen) { sayPhoto('No photo chosen.'); return; }
      if (!/^image\//.test(chosen.type)) { sayPhoto('That file is not a picture. Choose a photo.'); return; }
      var reader = new FileReader();
      reader.onload = function () {
        var picture = new Image();
        picture.onload = function () {
          var widest = 1200;
          var scale = Math.min(1, widest / Math.max(picture.width, picture.height));
          canvas.width = Math.max(1, Math.round(picture.width * scale));
          canvas.height = Math.max(1, Math.round(picture.height * scale));
          var context = canvas.getContext('2d');
          context.drawImage(picture, 0, 0, canvas.width, canvas.height);
          loaded = true;
          if (image) {
            image.src = picture.src;
            image.hidden = false;
            image.alt = 'The photo you chose, shown so a sighted helper can see what is being read.';
          }
          sayPhoto('Photo ready. Move the two sliders to the place you want, then read the colour.');
        };
        picture.onerror = function () { sayPhoto('That photo could not be opened. Try another one.'); };
        picture.src = reader.result;
      };
      reader.onerror = function () { sayPhoto('That photo could not be read. Try another one.'); };
      reader.readAsDataURL(chosen);
    });

    if (readPhoto) readPhoto.addEventListener('click', function () {
      if (!loaded) { sayPhoto('Choose a photo first.'); return; }
      var context = canvas.getContext('2d');
      var across = Math.max(0, Math.min(100, parseInt(x.value, 10) || 0));
      var down = Math.max(0, Math.min(100, parseInt(y.value, 10) || 0));
      var px = Math.min(canvas.width - 1, Math.round((across / 100) * (canvas.width - 1)));
      var py = Math.min(canvas.height - 1, Math.round((down / 100) * (canvas.height - 1)));
      var data;
      try { data = context.getImageData(px, py, 1, 1).data; }
      catch (e) { sayPhoto('This browser would not let the photo be read. Try another browser.'); return; }
      var rgb = { r: data[0], g: data[1], b: data[2] };
      var sentence = describe(rgb) + ' The spot was ' + across + ' per cent across and ' + down + ' per cent down the photo.';
      if (photoResult) photoResult.textContent = sentence;
      sayPhoto(sentence);
    });

    if (code && picker && !code.value) code.value = picker.value;
  }

  if (api.onReady) api.onReady(setup);
  else document.addEventListener('DOMContentLoaded', setup);
}());
