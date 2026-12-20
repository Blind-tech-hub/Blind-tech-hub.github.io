// A small QR code encoder that runs entirely in this page. No service, no
// library, no request: the text never leaves the device.
// Byte mode, error correction level M, versions 1 to 10 (up to 213 bytes).
(function () {
  var EC_BLOCKS = {
    1: [[1, 26, 16]],
    2: [[1, 44, 28]],
    3: [[1, 70, 44]],
    4: [[2, 50, 32]],
    5: [[2, 67, 43]],
    6: [[4, 43, 27]],
    7: [[4, 49, 31]],
    8: [[2, 60, 38], [2, 61, 39]],
    9: [[3, 58, 36], [2, 59, 37]],
    10: [[4, 69, 43], [1, 70, 44]],
  };
  var EC_PER_BLOCK = { 1: 10, 2: 16, 3: 26, 4: 18, 5: 24, 6: 16, 7: 18, 8: 22, 9: 22, 10: 26 };
  var ALIGN = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
    6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
  };
  var VERSION_BITS = {
    7: '000111110010010100', 8: '001000010110111100',
    9: '001001101010011001', 10: '001010010011010011',
  };

  // Galois field tables for Reed-Solomon.
  var EXP = new Uint8Array(512);
  var LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i += 1) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j += 1) EXP[j] = EXP[j - 255];
  })();

  function multiply(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function generatorPoly(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i += 1) {
      var next = new Array(poly.length + 1).fill(0);
      for (var j = 0; j < poly.length; j += 1) {
        next[j] ^= poly[j];
        next[j + 1] ^= multiply(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function remainder(data, degree) {
    var gen = generatorPoly(degree);
    var out = new Array(degree).fill(0);
    for (var i = 0; i < data.length; i += 1) {
      var factor = data[i] ^ out[0];
      out.shift();
      out.push(0);
      for (var j = 0; j < degree; j += 1) out[j] ^= multiply(gen[j + 1], factor);
    }
    return out;
  }

  function utf8Bytes(text) {
    if (window.TextEncoder) return Array.from(new TextEncoder().encode(text));
    var escaped = unescape(encodeURIComponent(text));
    var out = [];
    for (var i = 0; i < escaped.length; i += 1) out.push(escaped.charCodeAt(i));
    return out;
  }

  function dataCodewordsFor(version) {
    return EC_BLOCKS[version].reduce(function (sum, block) { return sum + block[0] * block[2]; }, 0);
  }

  function pickVersion(byteLength) {
    for (var v = 1; v <= 10; v += 1) {
      var headerBits = 4 + (v < 10 ? 8 : 16);
      if (headerBits + byteLength * 8 <= dataCodewordsFor(v) * 8) return v;
    }
    return 0;
  }

  function buildCodewords(bytes, version) {
    var bits = [];
    function push(value, length) {
      for (var i = length - 1; i >= 0; i -= 1) bits.push((value >> i) & 1);
    }
    push(4, 4);
    push(bytes.length, version < 10 ? 8 : 16);
    bytes.forEach(function (b) { push(b, 8); });
    var capacity = dataCodewordsFor(version) * 8;
    var terminator = Math.min(4, capacity - bits.length);
    for (var t = 0; t < terminator; t += 1) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var codewords = [];
    for (var i = 0; i < bits.length; i += 8) {
      var byte = 0;
      for (var b = 0; b < 8; b += 1) byte = (byte << 1) | bits[i + b];
      codewords.push(byte);
    }
    var pads = [0xec, 0x11];
    var p = 0;
    while (codewords.length < dataCodewordsFor(version)) {
      codewords.push(pads[p % 2]);
      p += 1;
    }

    // Split into blocks, add error correction, then interleave.
    var blocks = [];
    var at = 0;
    EC_BLOCKS[version].forEach(function (spec) {
      var count = spec[0];
      var total = spec[1];
      var dataLength = spec[2];
      for (var c = 0; c < count; c += 1) {
        var chunk = codewords.slice(at, at + dataLength);
        at += dataLength;
        blocks.push({ data: chunk, ecc: remainder(chunk, total - dataLength) });
      }
    });
    var out = [];
    var maxData = Math.max.apply(null, blocks.map(function (block) { return block.data.length; }));
    for (var d = 0; d < maxData; d += 1) {
      blocks.forEach(function (block) { if (d < block.data.length) out.push(block.data[d]); });
    }
    var eccLength = blocks[0].ecc.length;
    for (var e = 0; e < eccLength; e += 1) {
      blocks.forEach(function (block) { out.push(block.ecc[e]); });
    }
    return out;
  }

  function buildMatrix(codewords, version) {
    var size = version * 4 + 17;
    var modules = [];
    var isFunction = [];
    for (var y = 0; y < size; y += 1) {
      modules.push(new Array(size).fill(false));
      isFunction.push(new Array(size).fill(false));
    }
    function set(x, y, dark) {
      modules[y][x] = dark;
      isFunction[y][x] = true;
    }
    function finder(cx, cy) {
      for (var dy = -4; dy <= 4; dy += 1) {
        for (var dx = -4; dx <= 4; dx += 1) {
          var x = cx + dx;
          var y = cy + dy;
          if (x < 0 || y < 0 || x >= size || y >= size) continue;
          var distance = Math.max(Math.abs(dx), Math.abs(dy));
          set(x, y, distance !== 2 && distance !== 4);
        }
      }
    }
    finder(3, 3);
    finder(size - 4, 3);
    finder(3, size - 4);

    for (var i = 8; i < size - 8; i += 1) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }

    var centers = ALIGN[version];
    centers.forEach(function (cx) {
      centers.forEach(function (cy) {
        if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) return;
        for (var dy = -2; dy <= 2; dy += 1) {
          for (var dx = -2; dx <= 2; dx += 1) {
            set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
          }
        }
      });
    });

    // Reserve the format areas, then fill them once the mask is chosen.
    function drawFormat(mask) {
      var data = (0 << 3) | mask; // error correction level M is 00
      var bitsValue = data << 10;
      for (var bit = 14; bit >= 10; bit -= 1) {
        if (((bitsValue >> bit) & 1) !== 0) bitsValue ^= 0x537 << (bit - 10);
      }
      var format = ((data << 10) | bitsValue) ^ 0x5412;
      for (var k = 0; k <= 5; k += 1) set(8, k, ((format >> k) & 1) !== 0);
      set(8, 7, ((format >> 6) & 1) !== 0);
      set(8, 8, ((format >> 7) & 1) !== 0);
      set(7, 8, ((format >> 8) & 1) !== 0);
      for (var m = 9; m < 15; m += 1) set(14 - m, 8, ((format >> m) & 1) !== 0);
      for (var n = 0; n < 8; n += 1) set(size - 1 - n, 8, ((format >> n) & 1) !== 0);
      for (var q = 8; q < 15; q += 1) set(8, size - 15 + q, ((format >> q) & 1) !== 0);
      set(8, size - 8, true);
    }

    drawFormat(0);

    if (version >= 7) {
      var versionBits = VERSION_BITS[version];
      for (var v = 0; v < 18; v += 1) {
        var dark = versionBits.charAt(17 - v) === '1';
        var a = size - 11 + (v % 3);
        var b = Math.floor(v / 3);
        set(a, b, dark);
        set(b, a, dark);
      }
    }

    // Data, in the zigzag from the bottom right.
    var bitIndex = 0;
    var totalBits = codewords.length * 8;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert += 1) {
        for (var j = 0; j < 2; j += 1) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? size - 1 - vert : vert;
          if (!isFunction[y][x] && bitIndex < totalBits) {
            modules[y][x] = ((codewords[bitIndex >> 3] >> (7 - (bitIndex & 7))) & 1) !== 0;
            bitIndex += 1;
          }
        }
      }
    }

    var MASKS = [
      function (x, y) { return (x + y) % 2 === 0; },
      function (x, y) { return y % 2 === 0; },
      function (x, y) { return x % 3 === 0; },
      function (x, y) { return (x + y) % 3 === 0; },
      function (x, y) { return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0; },
      function (x, y) { return ((x * y) % 2) + ((x * y) % 3) === 0; },
      function (x, y) { return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; },
      function (x, y) { return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0; },
    ];

    function masked(maskIndex) {
      var grid = modules.map(function (row) { return row.slice(); });
      for (var yy = 0; yy < size; yy += 1) {
        for (var xx = 0; xx < size; xx += 1) {
          if (!isFunction[yy][xx] && MASKS[maskIndex](xx, yy)) grid[yy][xx] = !grid[yy][xx];
        }
      }
      return grid;
    }

    function penalty(grid) {
      var score = 0;
      for (var y1 = 0; y1 < size; y1 += 1) {
        var runColor = grid[y1][0];
        var runLength = 1;
        for (var x1 = 1; x1 < size; x1 += 1) {
          if (grid[y1][x1] === runColor) runLength += 1;
          else {
            if (runLength >= 5) score += 3 + (runLength - 5);
            runColor = grid[y1][x1];
            runLength = 1;
          }
        }
        if (runLength >= 5) score += 3 + (runLength - 5);
      }
      for (var x2 = 0; x2 < size; x2 += 1) {
        var colColor = grid[0][x2];
        var colRun = 1;
        for (var y2 = 1; y2 < size; y2 += 1) {
          if (grid[y2][x2] === colColor) colRun += 1;
          else {
            if (colRun >= 5) score += 3 + (colRun - 5);
            colColor = grid[y2][x2];
            colRun = 1;
          }
        }
        if (colRun >= 5) score += 3 + (colRun - 5);
      }
      for (var y3 = 0; y3 < size - 1; y3 += 1) {
        for (var x3 = 0; x3 < size - 1; x3 += 1) {
          var c = grid[y3][x3];
          if (c === grid[y3][x3 + 1] && c === grid[y3 + 1][x3] && c === grid[y3 + 1][x3 + 1]) score += 3;
        }
      }
      var pattern = [true, false, true, true, true, false, true, false, false, false, false];
      function matches(get) {
        var count = 0;
        for (var start = 0; start + 11 <= size; start += 1) {
          var hit = true;
          for (var k2 = 0; k2 < 11; k2 += 1) {
            if (get(start + k2) !== pattern[k2]) { hit = false; break; }
          }
          if (hit) count += 1;
          var flipped = true;
          for (var k3 = 0; k3 < 11; k3 += 1) {
            if (get(start + k3) !== pattern[10 - k3]) { flipped = false; break; }
          }
          if (flipped) count += 1;
        }
        return count;
      }
      for (var y4 = 0; y4 < size; y4 += 1) score += 40 * matches(function (x) { return grid[y4][x]; });
      for (var x4 = 0; x4 < size; x4 += 1) score += 40 * matches(function (y) { return grid[y][x4]; });
      var dark = 0;
      for (var y5 = 0; y5 < size; y5 += 1) for (var x5 = 0; x5 < size; x5 += 1) if (grid[y5][x5]) dark += 1;
      var percent = (dark * 100) / (size * size);
      score += 10 * Math.floor(Math.abs(percent - 50) / 5);
      return score;
    }

    var best = null;
    var bestScore = Infinity;
    for (var maskIndex = 0; maskIndex < 8; maskIndex += 1) {
      var grid = masked(maskIndex);
      var score = penalty(grid);
      if (score < bestScore) { bestScore = score; best = { grid: grid, mask: maskIndex }; }
    }
    // Put the chosen format bits into the final grid.
    var finalGrid = best.grid;
    var savedFunction = isFunction;
    modules = finalGrid.map(function (row) { return row.slice(); });
    isFunction = savedFunction.map(function (row) { return row.slice(); });
    drawFormat(best.mask);
    return { size: size, modules: modules };
  }

  window.BTHQR = {
    encode: function (text) {
      var bytes = utf8Bytes(text);
      var version = pickVersion(bytes.length);
      if (!version) {
        return { ok: false, message: 'That is ' + bytes.length + ' bytes, which is more than this page can put in a QR code (213 bytes, about 200 characters). Shorten it and try again.' };
      }
      var codewords = buildCodewords(bytes, version);
      var matrix = buildMatrix(codewords, version);
      return { ok: true, size: matrix.size, modules: matrix.modules, version: version, bytes: bytes.length };
    },
    draw: function (canvas, result, scale) {
      var quiet = 4;
      var modules = result.modules;
      var total = result.size + quiet * 2;
      var pixel = scale || Math.max(2, Math.floor(600 / total));
      canvas.width = total * pixel;
      canvas.height = total * pixel;
      var context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#000000';
      for (var y = 0; y < result.size; y += 1) {
        for (var x = 0; x < result.size; x += 1) {
          if (modules[y][x]) {
            context.fillRect((x + quiet) * pixel, (y + quiet) * pixel, pixel, pixel);
          }
        }
      }
    },
  };
})();
