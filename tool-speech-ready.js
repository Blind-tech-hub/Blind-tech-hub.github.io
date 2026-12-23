/* Blind Tech Hub: prepare text for speech.
   Rewrites text so a speech engine or screen reader says it properly:
   abbreviations in words, symbols in words, dates in words, units in words.
   Everything runs in this page. Nothing is sent anywhere.
   The shared helpers (status, read, write, doc, speech) come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var status = api.status;
  var speech = api.speech;

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

  var SHORT_MONTHS = {
    jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
    jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11
  };

  var SHORT_DAYS = {
    mon: 'Monday', tue: 'Tuesday', tues: 'Tuesday', wed: 'Wednesday',
    thu: 'Thursday', thur: 'Thursday', thurs: 'Thursday',
    fri: 'Friday', sat: 'Saturday', sun: 'Sunday'
  };

  var UNITS = {
    kg: 'kilograms', kgs: 'kilograms', km: 'kilometres', cm: 'centimetres',
    mm: 'millimetres', ml: 'millilitres', ft: 'feet', gb: 'gigabytes',
    mb: 'megabytes', kb: 'kilobytes', tb: 'terabytes', kmph: 'kilometres an hour'
  };

  var MONEY = { '\u20B9': 'rupees', '$': 'dollars', '\u00A3': 'pounds', '\u20AC': 'euros' };

  /* Every rule is one kind of change. The group is what the summary counts. */
  function rule(group, name, find, to) {
    return { group: group, name: name, find: find, to: to };
  }

  /* A short form can also be the end of a sentence, as in "at 9:30 a.m. He
     said". The full stop belongs to both, so put it back when a new sentence
     starts straight after, and leave it off when the sentence carries on. */
  function sentenceSafe(word) {
    return function (whole) {
      var text = String(arguments[arguments.length - 1]);
      var offset = arguments[arguments.length - 2];
      var after = text.slice(offset + whole.length);
      if (/^\s+[A-Z\u2018\u201C"']/.test(after)) return word + '.';
      return word;
    };
  }

  function fixedAbbreviations() {
    return [
      rule('abbreviation', 'titles', /\bMr\./g, 'Mister'),
      rule('abbreviation', 'titles', /\bMrs\./g, 'Missus'),
      rule('abbreviation', 'titles', /\bMs\./g, 'Miss'),
      rule('abbreviation', 'titles', /\bDr\./g, 'Doctor'),
      rule('abbreviation', 'titles', /\bProf\./g, 'Professor'),
      rule('abbreviation', 'titles', /\bJr\./g, 'Junior'),
      rule('abbreviation', 'titles', /\bSr\./g, 'Senior'),
      rule('abbreviation', 'Latin short forms', /\be\.g\./gi, sentenceSafe('for example')),
      rule('abbreviation', 'Latin short forms', /\bi\.e\./gi, sentenceSafe('that is')),
      rule('abbreviation', 'Latin short forms', /\betc\./gi, sentenceSafe('et cetera')),
      rule('abbreviation', 'Latin short forms', /\bvs\.?\s/gi, 'versus '),
      rule('abbreviation', 'short words', /\bapprox\./gi, sentenceSafe('approximately')),
      rule('abbreviation', 'short words', /\bFig\./g, sentenceSafe('Figure')),
      rule('abbreviation', 'short words', /\bNo\.(?=\s*\d)/g, 'Number'),
      rule('abbreviation', 'short words', /\bDept\./g, sentenceSafe('Department')),
      rule('abbreviation', 'short words', /\bGovt\./g, sentenceSafe('Government')),
      rule('abbreviation', 'short words', /\bPvt\./g, sentenceSafe('Private')),
      rule('abbreviation', 'short words', /\bLtd\./g, sentenceSafe('Limited')),
      rule('abbreviation', 'short words', /\byrs\b/gi, 'years'),
      rule('abbreviation', 'short words', /\bhrs\b/gi, 'hours'),
      rule('abbreviation', 'short words', /\bmins\b/gi, 'minutes'),
      rule('abbreviation', 'short words', /\bw\//gi, 'with '),
      rule('abbreviation', 'short words', /\bb\/w\b/gi, 'between'),
      rule('abbreviation', 'times of day', /\ba\.\s?m\./gi, sentenceSafe('AM')),
      rule('abbreviation', 'times of day', /\bp\.\s?m\./gi, sentenceSafe('PM'))
    ];
  }

  function monthRule() {
    return rule('abbreviation', 'month names', /\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)\.(?=\s|,|$)/gi,
      function (whole, short) {
        return MONTHS[SHORT_MONTHS[short.toLowerCase()]];
      });
  }

  function dayRule() {
    return rule('abbreviation', 'day names', /\b(mon|tues?|wed|thu|thur|thurs|fri|sat|sun)\.(?=\s|,|$)/gi,
      function (whole, short) {
        return SHORT_DAYS[short.toLowerCase()];
      });
  }

  function unitRules() {
    return [
      rule('unit', 'units', /\b(\d+(?:[.,]\d+)?)\s?(kg|kgs|km|cm|mm|ml|ft|gb|mb|kb|tb|kmph)\b/gi,
        function (whole, number, unit) {
          return number + ' ' + UNITS[unit.toLowerCase()];
        }),
      rule('unit', 'units', /\b(\d+(?:[.,]\d+)?)\s?km\/h\b/gi,
        function (whole, number) { return number + ' kilometres an hour'; }),
      rule('unit', 'times', /\b(\d+)x\b/gi,
        function (whole, number) { return number + ' times'; })
    ];
  }

  function symbolRules() {
    return [
      rule('symbol', 'and', /&/g, ' and '),
      rule('symbol', 'at', /@/g, ' at '),
      rule('symbol', 'percent', /%/g, ' percent'),
      rule('symbol', 'degrees', /\u00B0\s?C\b/g, ' degrees Celsius'),
      rule('symbol', 'degrees', /\u00B0\s?F\b/g, ' degrees Fahrenheit'),
      rule('symbol', 'degrees', /\u00B0/g, ' degrees'),
      rule('symbol', 'plus and equals', / \+ /g, ' plus '),
      rule('symbol', 'plus and equals', / = /g, ' equals '),
      rule('symbol', 'plus and equals', /\u00D7/g, ' times '),
      rule('symbol', 'plus and equals', /\u00F7/g, ' divided by '),
      rule('symbol', 'number sign', /#(?=\d)/g, 'number '),
      rule('symbol', 'arrows', /\u2192/g, ' to '),
      rule('symbol', 'marks', /[_\*`]/g, ''),
      rule('symbol', 'marks', /^[ \t]*[\u2022\u25AA\u25E6\u25CF][ \t]*/gm, ''),
      rule('symbol', 'marks', /\u00A9/g, ' copyright '),
      rule('symbol', 'marks', /\u00AE/g, ' registered '),
      rule('symbol', 'marks', /\u2122/g, ' trademark '),
      rule('symbol', 'marks', /~/g, ' about '),
      rule('symbol', 'quotation marks', /[\u2018\u2019]/g, "'"),
      rule('symbol', 'quotation marks', /[\u201C\u201D]/g, '"'),
      rule('symbol', 'spaces', /\u00A0/g, ' '),
      rule('symbol', 'spaces', /[\u200B-\u200D\uFEFF]/g, ''),
      rule('symbol', 'dashes', / [\u2013\u2014] /g, ', ')
    ];
  }

  function moneyRule() {
    return rule('money', 'amounts', /([\u20B9$\u00A3\u20AC])\s?(\d[\d,]*(?:\.\d+)?)/g,
      function (whole, sign, amount) {
        return amount + ' ' + MONEY[sign];
      });
  }

  function rupeesRule() {
    return rule('money', 'amounts', /\bRs\.?\s?(?=\d)/g, 'Rupees ');
  }

  function rangeRule() {
    return rule('range', 'ranges', /(?<![\d.,])(\d{1,4})\s*[-\u2013]\s*(\d{1,4})(?![\d.,])/g,
      function (whole, from, to) { return from + ' to ' + to; });
  }

  /* A date written in numbers is said in words, so the engine cannot read
     3/12/2026 as a fraction or a phone number. */
  function dateRules(monthFirst) {
    function speak(year, month, day) {
      var m = MONTHS[month];
      if (!m || !day || day > 31) return null;
      return day + ' ' + m + ' ' + year;
    }

    function fullYear(text) {
      var year = Number(text);
      if (text.length === 2) year = year < 50 ? 2000 + year : 1900 + year;
      return year;
    }

    return [
      rule('date', 'dates', /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g,
        function (whole, year, month, day) {
          var out = speak(year, Number(month) - 1, Number(day));
          return out || whole;
        }),
      rule('date', 'dates', /\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})\b/g,
        function (whole, first, second, year) {
          var day = monthFirst ? second : first;
          var month = monthFirst ? first : second;
          var out = speak(fullYear(year), Number(month) - 1, Number(day));
          return out || whole;
        })
    ];
  }

  function applyRule(text, item) {
    item.count = 0;
    item.example = null;
    return text.replace(item.find, function (whole) {
      var out;
      if (typeof item.to === 'function') {
        out = item.to.apply(null, arguments);
      } else {
        out = item.to;
      }
      item.count++;
      if (!item.example && out !== whole) {
        item.example = whole.replace(/\s+/g, ' ').trim() + ' becomes ' + String(out).replace(/\s+/g, ' ').trim();
      }
      return out;
    });
  }

  function addFullStops(text) {
    var lines = text.split('\n');
    var count = 0;
    var example = null;
    var fixed = lines.map(function (line) {
      var trimmed = line.replace(/[ \t]+$/, '');
      if (!trimmed.trim()) return trimmed;
      if (/[.!?:;,)\]"']$/.test(trimmed)) return trimmed;
      count++;
      if (!example) example = trimmed.slice(0, 40) + ' becomes ' + trimmed.slice(0, 40) + '.';
      return trimmed + '.';
    });
    return { text: fixed.join('\n'), count: count, example: example };
  }

  function prepare(text, options) {
    var rules = fixedAbbreviations();
    rules.push(monthRule());
    rules.push(dayRule());
    if (options.money) { rules.push(moneyRule()); rules.push(rupeesRule()); }
    rules = rules.concat(symbolRules());
    rules = rules.concat(unitRules());
    if (options.dates) {
      rules = rules.concat(dateRules(options.monthFirst));
    }
    rules.push(rangeRule());

    var out = text.replace(/\r\n?/g, '\n');
    var used = [];
    rules.forEach(function (item) {
      out = applyRule(out, item);
      if (item.count > 0) used.push(item);
    });

    var stops = { count: 0, example: null };
    if (options.stops) {
      stops = addFullStops(out);
      out = stops.text;
    }

    out = out.replace(/[ \t]{2,}/g, ' ');
    out = out.replace(/[ \t]+\n/g, '\n');
    out = out.replace(/\n{3,}/g, '\n\n');
    out = out.replace(/^ +/gm, '');
    out = out.trim();

    return { text: out, used: used, stops: stops };
  }

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function setup() {
    var input = document.getElementById('ready-text');
    var out = document.getElementById('ready-out');
    var button = document.getElementById('ready-go');
    var copy = document.getElementById('ready-copy');
    var speakButton = document.getElementById('ready-speak');
    var stopButton = document.getElementById('ready-stop');
    var dateMode = document.getElementById('ready-dates');
    var money = document.getElementById('ready-money');
    var stops = document.getElementById('ready-stops');
    var changes = document.getElementById('ready-changes');
    var lastText = '';

    if (!input || !out || !button) return;

    button.addEventListener('click', function () {
      if (!input.value.trim()) {
        status('There is nothing in the box to prepare. Paste or type some text first.');
        input.focus();
        return;
      }
      var mode = dateMode ? dateMode.value : 'day';
      var result = prepare(input.value, {
        dates: mode !== 'none',
        monthFirst: mode === 'month',
        money: !money || money.checked,
        stops: !stops || stops.checked
      });
      lastText = result.text;
      out.value = result.text;

      var groups = {};
      var order = [];
      result.used.forEach(function (item) {
        if (!groups[item.group]) { groups[item.group] = { count: 0, names: [] }; order.push(item.group); }
        groups[item.group].count += item.count;
        if (groups[item.group].names.indexOf(item.name) === -1) groups[item.group].names.push(item.name);
      });
      var total = 0;
      order.forEach(function (group) { total += groups[group].count; });
      if (result.stops.count) {
        if (!groups['punctuation']) { groups['punctuation'] = { count: 0, names: [] }; order.push('punctuation'); }
        groups['punctuation'].count += result.stops.count;
        total += result.stops.count;
      }

      if (changes) {
        changes.textContent = '';
        result.used.forEach(function (item) {
          if (!item.example) return;
          var li = document.createElement('li');
          li.textContent = item.example;
          changes.appendChild(li);
        });
        if (result.stops.count && result.stops.example) {
          var stopLine = document.createElement('li');
          stopLine.textContent = result.stops.example;
          changes.appendChild(stopLine);
        }
      }

      if (total === 0) {
        status('Nothing needed changing. Your text is already said the way it is written, so the box below holds it unchanged.');
      } else {
        var parts = order.map(function (group) {
          return group + ': ' + groups[group].count;
        });
        status('Prepared. ' + plural(total, 'change') + ' (' + parts.join(', ') + '). '
          + 'The prepared text is in the box below, and the changes are listed after it.');
      }
      out.focus();
    });

    if (copy) {
      copy.addEventListener('click', function () {
        if (!out.value) {
          status('There is no prepared text to copy yet. Choose Prepare it first.');
          return;
        }
        function fallback() {
          out.focus();
          out.select();
          status('The text is selected. Press your copy shortcut now.');
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(out.value).then(function () {
            status('Prepared text copied to the clipboard.');
          }).catch(fallback);
        } else {
          fallback();
        }
      });
    }

    if (speakButton && speech) {
      speakButton.addEventListener('click', function () {
        var text = out.value || lastText;
        if (!text) {
          status('There is nothing to read yet. Choose Prepare it first.');
          return;
        }
        speech.cancel();
        var utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.onend = function () { status('Finished reading the prepared text.'); };
        utterance.onerror = function () { status('Reading stopped.'); };
        speech.speak(utterance);
        status('Reading the prepared text aloud.');
      });
      if (stopButton) {
        stopButton.addEventListener('click', function () {
          speech.cancel();
          status('Reading stopped.');
        });
      }
    } else if (speakButton) {
      speakButton.disabled = true;
    }
  }

  api.onReady(setup);
}());
