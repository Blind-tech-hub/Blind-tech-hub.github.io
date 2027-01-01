/* Blind Tech Hub: the unit converter.
   Loaded only by its own page. Every conversion is done in this browser. */
(function () {
  'use strict';

  var api = window.BTH || {};

  /* Each unit carries the number of base units in it. Temperature is handled
     on its own, because it does not scale from zero the way the others do. */
  var KINDS = {
    length: {
      name: 'length',
      units: [
        ['Millimetres', 0.001], ['Centimetres', 0.01], ['Metres', 1], ['Kilometres', 1000],
        ['Inches', 0.0254], ['Feet', 0.3048], ['Yards', 0.9144], ['Miles', 1609.344]
      ]
    },
    weight: {
      name: 'weight',
      units: [
        ['Milligrams', 0.000001], ['Grams', 0.001], ['Kilograms', 1], ['Tonnes', 1000],
        ['Ounces', 0.028349523125], ['Pounds', 0.45359237]
      ]
    },
    temperature: { name: 'temperature', units: [['Celsius', 1], ['Fahrenheit', 1], ['Kelvin', 1]] },
    volume: {
      name: 'volume',
      units: [
        ['Millilitres', 0.001], ['Litres', 1], ['Cups of 240 millilitres', 0.24],
        ['Pints, US', 0.473176473], ['Gallons, US', 3.785411784]
      ]
    },
    speed: {
      name: 'speed',
      units: [['Kilometres an hour', 1], ['Metres a second', 3.6], ['Miles an hour', 1.609344]]
    },
    time: {
      name: 'time',
      units: [['Seconds', 1], ['Minutes', 60], ['Hours', 3600], ['Days', 86400], ['Weeks', 604800]]
    },
    data: {
      name: 'data size',
      units: [['Bytes', 1], ['Kilobytes', 1000], ['Megabytes', 1000000], ['Gigabytes', 1000000000], ['Kibibytes', 1024], ['Mebibytes', 1048576]]
    }
  };

  function setup() {
    var kind = document.getElementById('unit-kind');
    var value = document.getElementById('unit-value');
    var from = document.getElementById('unit-from');
    var to = document.getElementById('unit-to');
    var convert = document.getElementById('unit-convert');
    var swap = document.getElementById('unit-swap');
    var status = document.getElementById('unit-status');
    var result = document.getElementById('unit-result');
    if (!kind || !from || !to) return;

    function say(line) { if (status) status.textContent = line; }

    function fillUnits() {
      var units = (KINDS[kind.value] || KINDS.length).units;
      var keepFrom = from.value;
      var keepTo = to.value;
      from.textContent = '';
      to.textContent = '';
      units.forEach(function (unit, index) {
        var a = document.createElement('option');
        a.value = String(index);
        a.textContent = unit[0];
        from.appendChild(a);
        var b = document.createElement('option');
        b.value = String(index);
        b.textContent = unit[0];
        to.appendChild(b);
      });
      from.value = keepFrom && Number(keepFrom) < units.length ? keepFrom : '0';
      to.value = keepTo && Number(keepTo) < units.length ? keepTo : String(Math.min(1, units.length - 1));
    }

    function toCelsius(amount, unit) {
      if (unit === 'Celsius') return amount;
      if (unit === 'Fahrenheit') return (amount - 32) * 5 / 9;
      return amount - 273.15;
    }

    function fromCelsius(celsius, unit) {
      if (unit === 'Celsius') return celsius;
      if (unit === 'Fahrenheit') return celsius * 9 / 5 + 32;
      return celsius + 273.15;
    }

    function pretty(number) {
      if (!isFinite(number)) return '';
      var rounded = Math.abs(number) >= 1000 ? number.toFixed(2) : String(Number(number.toPrecision(6)));
      return rounded;
    }

    function doConvert() {
      var amount = parseFloat(value.value);
      if (isNaN(amount)) { say('Type the amount you want to convert first.'); return; }
      var units = (KINDS[kind.value] || KINDS.length).units;
      var fromUnit = units[Number(from.value)] || units[0];
      var toUnit = units[Number(to.value)] || units[0];
      var answer;
      if (kind.value === 'temperature') {
        answer = fromCelsius(toCelsius(amount, fromUnit[0]), toUnit[0]);
      } else {
        answer = amount * fromUnit[1] / toUnit[1];
      }
      if (!isFinite(answer)) { say('That could not be worked out. Check the amount.'); return; }
      var sentence = amount + ' ' + fromUnit[0].toLowerCase() + ' is ' + pretty(answer) + ' ' + toUnit[0].toLowerCase() + '.';
      if (result) result.textContent = sentence;
      say(sentence);
    }

    kind.addEventListener('change', function () {
      fillUnits();
      if (result) result.textContent = 'The answer appears here.';
      say('Now converting ' + KINDS[kind.value].name + '.');
    });
    convert.addEventListener('click', doConvert);
    swap.addEventListener('click', function () {
      var a = from.value;
      from.value = to.value;
      to.value = a;
      if (result) result.textContent = 'The answer appears here.';
      say('The two units are swapped. Convert again to see the answer.');
    });

    fillUnits();
  }

  if (api.onReady) api.onReady(setup);
  else document.addEventListener('DOMContentLoaded', setup);
}());
