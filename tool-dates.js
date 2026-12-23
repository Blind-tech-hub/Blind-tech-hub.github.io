/* Blind Tech Hub: the date and age calculator tool.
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

  var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function readDate(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    if (!match) return null;
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    var probe = new Date(Date.UTC(year, month - 1, day));
    if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;
    return { year: year, month: month, day: day };
  }

  function daysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function dayWord(date) {
    return WEEKDAYS[new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay()];
  }

  function niceDate(date) {
    return date.day + ' ' + MONTHS[date.month - 1] + ' ' + date.year;
  }

  function setupDates() {
    var first = document.getElementById('date-a');
    var second = document.getElementById('date-b');
    var work = document.getElementById('date-work');
    var dateStatus = document.getElementById('date-status');
    if (!first || !second || !work) return;

    function say(line) { dateStatus.textContent = line; }

    work.addEventListener('click', function () {
      var a = readDate(first.value);
      var b = readDate(second.value);
      if (!a || !b) { say('Choose both dates first. ' + (!a && first.value ? 'The first date is not a real date. ' : '') + (!b && second.value ? 'The second date is not a real date. ' : '') + 'Nothing was worked out.'); return; }
      var earlier = a;
      var later = b;
      var swapped = false;
      var aDays = Date.UTC(a.year, a.month - 1, a.day);
      var bDays = Date.UTC(b.year, b.month - 1, b.day);
      if (aDays > bDays) { earlier = b; later = a; swapped = true; }
      var years = later.year - earlier.year;
      var months = later.month - earlier.month;
      var days = later.day - earlier.day;
      if (days < 0) {
        months -= 1;
        var previousMonth = later.month - 1;
        var previousYear = later.year;
        if (previousMonth === 0) { previousMonth = 12; previousYear -= 1; }
        days += daysInMonth(previousYear, previousMonth);
      }
      if (months < 0) { years -= 1; months += 12; }
      var totalDays = Math.round((bDays - aDays) / 86400000);
      var parts = [];
      if (years) parts.push(years + (years === 1 ? ' year' : ' years'));
      if (months) parts.push(months + (months === 1 ? ' month' : ' months'));
      if (days || !parts.length) parts.push(days + (days === 1 ? ' day' : ' days'));
      var line = (swapped ? 'The second date is earlier, so I counted from ' + niceDate(earlier) + ' to ' + niceDate(later) + '. ' : 'From ' + niceDate(earlier) + ' to ' + niceDate(later) + ' is ');
      line += parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
      line += '.';
      line += ' ' + niceDate(earlier) + ' was a ' + dayWord(earlier) + ', and ' + niceDate(later) + ' is a ' + dayWord(later) + '.';
      line += ' That is ' + Math.abs(totalDays) + ' day' + (Math.abs(totalDays) === 1 ? '' : 's') + ' apart.';
      say(line);
    });
  }

  api.onReady(setupDates);
}());
