/* Blind Tech Hub: build an accessible form.
   Describe the fields, and the HTML that comes out is right for a screen
   reader from the start: a label pointing at every box, hints tied to their
   box with aria-describedby, radio buttons in a fieldset with a legend, and
   required marked with the attribute a reader announces.
   Everything runs in this page. The shared helpers come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var status = api.status;

  var KINDS = {
    text: 'Single line of text',
    email: 'Email address',
    phone: 'Phone number',
    number: 'Whole number',
    date: 'Date',
    long: 'Long text, several lines',
    select: 'Dropdown list',
    radios: 'Radio buttons, one choice',
    checkbox: 'One tick box'
  };

  var AUTOCOMPLETE = { text: '', email: 'email', phone: 'tel', number: '', date: '', long: '' };

  var fields = [];

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');
  }

  function slug(text, taken) {
    var base = String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'field';
    var name = base;
    var n = 2;
    while (taken[name]) { name = base + '-' + n; n++; }
    taken[name] = true;
    return name;
  }

  function choicesOf(field) {
    return String(field.choices || '').split('\n').map(function (line) { return line.trim(); }).filter(Boolean);
  }

  function fieldHtml(field, taken) {
    var id = slug(field.label, taken);
    var name = id.replace(/-/g, '_');
    var label = escapeHtml(field.label);
    var hintId = id + '-hint';
    var hint = field.hint ? escapeHtml(field.hint) : '';
    var described = field.hint ? ' aria-describedby="' + hintId + '"' : '';
    var required = field.required ? ' required' : '';
    var out = [];

    function hintLine(pad) {
      if (!hint) return;
      out.push(pad + '<p class="hint" id="' + hintId + '">' + hint + '</p>');
    }

    if (field.type === 'radios') {
      var choices = choicesOf(field);
      out.push('  <fieldset class="field">');
      out.push('    <legend>' + label + (field.required ? ' (required)' : '') + '</legend>');
      hintLine('    ');
      choices.forEach(function (choice, index) {
        out.push('    <label><input type="radio" name="' + name + '" value="' + escapeHtml(choice) + '"'
          + (field.required && index === 0 ? ' required' : '') + '> ' + escapeHtml(choice) + '</label>');
      });
      out.push('  </fieldset>');
      return out.join('\n');
    }

    if (field.type === 'checkbox') {
      out.push('  <div class="field">');
      out.push('    <label><input type="checkbox" name="' + name + '" value="yes"' + required + described + '> ' + label + '</label>');
      if (hint) out.push('    <p class="hint" id="' + hintId + '">' + hint + '</p>');
      out.push('  </div>');
      return out.join('\n');
    }

    if (field.type === 'select') {
      out.push('  <div class="field">');
      out.push('    <label for="' + id + '">' + label + (field.required ? ' (required)' : '') + '</label>');
      hintLine('    ');
      out.push('    <select id="' + id + '" name="' + name + '"' + required + described + '>');
      out.push('      <option value="">Choose one</option>');
      choicesOf(field).forEach(function (choice) {
        out.push('      <option value="' + escapeHtml(choice) + '">' + escapeHtml(choice) + '</option>');
      });
      out.push('    </select>');
      out.push('  </div>');
      return out.join('\n');
    }

    if (field.type === 'long') {
      out.push('  <div class="field">');
      out.push('    <label for="' + id + '">' + label + (field.required ? ' (required)' : '') + '</label>');
      hintLine('    ');
      out.push('    <textarea id="' + id + '" name="' + name + '" rows="4"' + required + described + '></textarea>');
      out.push('  </div>');
      return out.join('\n');
    }

    var auto = AUTOCOMPLETE[field.type];
    out.push('  <div class="field">');
    out.push('    <label for="' + id + '">' + label + (field.required ? ' (required)' : '') + '</label>');
    hintLine('    ');
    out.push('    <input type="' + field.type + '" id="' + id + '" name="' + name + '"'
      + (auto ? ' autocomplete="' + auto + '"' : '') + required + described + '>');
    out.push('  </div>');
    return out.join('\n');
  }

  function build() {
    var titleBox = document.getElementById('fb-title');
    var actionBox = document.getElementById('fb-action');
    var title = titleBox ? titleBox.value.trim() : '';
    var action = actionBox ? actionBox.value.trim() : '';
    var taken = {};
    var lines = [];
    lines.push('<form' + (action ? ' action="' + escapeHtml(action) + '"' : ' action="#"') + ' method="post">');
    if (title) lines.push('  <h2>' + escapeHtml(title) + '</h2>');
    fields.forEach(function (field) {
      lines.push(fieldHtml(field, taken));
    });
    lines.push('  <p class="actions"><button type="submit">Send</button></p>');
    lines.push('</form>');
    return lines.join('\n');
  }

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function render() {
    var list = document.getElementById('fb-fields');
    var empty = document.getElementById('fb-empty');
    var code = document.getElementById('fb-code');
    var preview = document.getElementById('fb-preview');
    if (!list) return;

    list.textContent = '';
    fields.forEach(function (field, position) {
      var li = document.createElement('li');
      li.className = 'item';
      var heading = document.createElement('h3');
      heading.textContent = field.label;
      li.appendChild(heading);
      var detail = document.createElement('p');
      detail.className = 'meta';
      var bits = [KINDS[field.type] || field.type];
      if (field.required) bits.push('must be filled in');
      if (field.hint) bits.push('hint: ' + field.hint);
      if (field.type === 'select' || field.type === 'radios') bits.push(plural(choicesOf(field).length, 'choice'));
      detail.textContent = bits.join(', ');
      li.appendChild(detail);
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove ' + field.label;
      remove.addEventListener('click', function () {
        fields.splice(position, 1);
        render();
        status('Removed. ' + (fields.length ? plural(fields.length, 'field') + ' left.' : 'The form is empty again.'));
      });
      li.appendChild(remove);
      list.appendChild(li);
    });

    if (empty) empty.hidden = fields.length > 0;

    var html = build();
    if (code) code.value = html;
    if (preview) {
      if (!fields.length) {
        preview.textContent = 'The form will appear here as you add fields.';
      } else {
        preview.innerHTML = html;
        var form = preview.querySelector('form');
        if (form) {
          form.addEventListener('submit', function (event) {
            event.preventDefault();
            status('That was the preview, so nothing was sent. The real form sends to whatever you put in the action attribute.');
          });
        }
      }
    }
  }

  function setup() {
    var label = document.getElementById('fb-label');
    var kind = document.getElementById('fb-type');
    var choices = document.getElementById('fb-choices');
    var hint = document.getElementById('fb-hint');
    var required = document.getElementById('fb-required');
    var add = document.getElementById('fb-add');
    var clear = document.getElementById('fb-clear');
    var copy = document.getElementById('fb-copy');
    var code = document.getElementById('fb-code');
    if (!add || !label) return;

    add.addEventListener('click', function () {
      var text = label.value.trim();
      if (!text) {
        status('Type the label first. It is the words a screen reader reads for the box, so it needs to say what goes in it.');
        label.focus();
        return;
      }
      var type = kind ? kind.value : 'text';
      var needsChoices = type === 'select' || type === 'radios';
      if (needsChoices && !String(choices ? choices.value : '').trim()) {
        status('A ' + (KINDS[type] || type).toLowerCase() + ' needs choices. Type them in the choices box, one on each line.');
        if (choices) choices.focus();
        return;
      }
      fields.push({
        label: text,
        type: type,
        required: !!(required && required.checked),
        hint: hint ? hint.value.trim() : '',
        choices: choices ? choices.value : ''
      });
      render();
      label.value = '';
      if (hint) hint.value = '';
      if (choices) choices.value = '';
      if (required) required.checked = false;
      status('Added "' + text + '". ' + plural(fields.length, 'field') + ' so far, and the form and its HTML are up to date below.');
      label.focus();
    });

    if (clear) {
      clear.addEventListener('click', function () {
        fields = [];
        render();
        status('Started again. The form is empty.');
      });
    }

    if (copy && code) {
      copy.addEventListener('click', function () {
        if (!fields.length) {
          status('There is no HTML to copy yet. Add a field first.');
          return;
        }
        function fallback() {
          code.focus();
          code.select();
          status('The HTML is selected. Press your copy shortcut now.');
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code.value).then(function () {
            status('HTML copied to the clipboard.');
          }).catch(fallback);
        } else {
          fallback();
        }
      });
    }

    ['fb-title', 'fb-action'].forEach(function (id) {
      var box = document.getElementById(id);
      if (box) box.addEventListener('input', render);
    });

    render();
  }

  api.onReady(setup);
}());
