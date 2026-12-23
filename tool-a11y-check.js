/* Blind Tech Hub: check a page for screen reader problems.
   Reads the HTML of a page and lists what a screen reader would stumble on:
   pictures with no description, buttons with no name, fields with no label,
   heading levels that jump, vague link text and more.
   Everything runs in this page. The only thing it fetches is a page of this
   same site, chosen from the list, which is why no key and no account is
   needed. The shared helpers come from site.js. */
(function () {
  'use strict';

  var api = window.BTH;
  var status = api.status;

  var VAGUE = ['click here', 'here', 'read more', 'more', 'link', 'this link', 'learn more', 'go', 'details', 'click'];

  function textOf(node) {
    return (node.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function nameOf(el) {
    var labelled = el.getAttribute('aria-labelledby');
    if (labelled) {
      var doc = el.ownerDocument;
      var found = labelled.split(/\s+/).map(function (id) { return doc.getElementById(id); })
        .filter(Boolean).map(textOf).join(' ').trim();
      if (found) return found;
    }
    return (el.getAttribute('aria-label') || el.getAttribute('title') || textOf(el)).trim();
  }

  function pictureAlt(el) {
    var img = el.querySelector('img');
    return img ? (img.getAttribute('alt') || '').trim() : '';
  }

  /* Where the thing is, said in words, so someone who cannot see the page can
     still find it: "button 4 of 9 on the page, class icon". */
  function point(el, doc) {
    var bits = [];
    var tag = el.tagName.toLowerCase();
    bits.push(tag);
    var same = doc.getElementsByTagName(el.tagName);
    var at = Array.prototype.indexOf.call(same, el) + 1;
    bits.push(same.length > 1 ? at + ' of ' + same.length + ' on the page' : 'the only one on the page');
    if (el.id) bits.push('id ' + el.id);
    var text = textOf(el).slice(0, 40);
    if (text) bits.push('"' + text + '"');
    if (!text) {
      var where = el.getAttribute('src') || el.getAttribute('href');
      if (where) bits.push(where);
      else if (el.getAttribute('class')) bits.push('class ' + el.getAttribute('class'));
      else if (el.getAttribute('name')) bits.push('name ' + el.getAttribute('name'));
    }
    return bits.join(', ');
  }

  function list(items) {
    return Array.prototype.slice.call(items);
  }

  function checkDocument(doc, wholePage) {
    var findings = [];

    function add(severity, title, detail, elements, pointer) {
      if (!elements || !elements.length) return;
      findings.push({
        severity: severity,
        title: title,
        detail: detail,
        count: elements.length,
        examples: elements.slice(0, 3).map(function (el) { return pointer ? pointer(el, doc) : point(el, doc); })
      });
    }

    var images = list(doc.querySelectorAll('img')).filter(function (img) {
      return !img.hasAttribute('alt');
    });
    add('must', 'Pictures with no description',
      'A screen reader says the file name of the picture, or nothing at all. If the picture tells you something, write it in alt. If it is only decoration, use alt="" so the reader skips it.',
      images, function (img) { return point(img, doc); });

    var buttons = list(doc.querySelectorAll('button, [role="button"]')).filter(function (b) {
      return !nameOf(b);
    });
    add('must', 'Buttons with no name',
      'The reader says "button" and nothing else, so nobody knows what it does. Put words inside the button, or an aria-label on it.',
      buttons);

    var links = list(doc.querySelectorAll('a[href]')).filter(function (a) {
      if (a.getAttribute('aria-label') || a.getAttribute('aria-labelledby') || a.getAttribute('title')) return false;
      if (textOf(a)) return false;
      if (pictureAlt(a)) return false;
      return true;
    });
    add('must', 'Links with no words',
      'A link with no text is announced as "link" on its own, so there is no way to tell where it goes. Add words, or an aria-label.',
      links);

    var fields = list(doc.querySelectorAll('input, select, textarea')).filter(function (el) {
      var type = (el.getAttribute('type') || '').toLowerCase();
      if (['hidden', 'submit', 'button', 'reset', 'image'].indexOf(type) !== -1) return false;
      if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title')) return false;
      if (el.closest && el.closest('label')) return false;
      var id = el.getAttribute('id');
      if (id) {
        var escaped = id.replace(/["\\]/g, '\\$&');
        if (doc.querySelector('label[for="' + escaped + '"]')) return false;
      }
      return true;
    });
    add('must', 'Boxes with no label',
      'A text box, list or tick box with no label is announced with nothing to say what goes in it. Every box needs a label pointing at it.',
      fields);

    var frames = list(doc.querySelectorAll('iframe:not([title]), frame:not([title])'));
    add('must', 'Frames with no title',
      'The reader cannot say what an untitled frame is, so the reader user is dropped into it with no warning. Give it a title.',
      frames);

    var hiddenFocus = list(doc.querySelectorAll('[aria-hidden="true"]')).filter(function (el) {
      if (el.matches && el.matches('a[href], button, input, select, textarea')) return true;
      return el.querySelector && el.querySelector('a[href], button, input, select, textarea');
    });
    add('must', 'Hidden things you can still reach',
      'Part of the page is hidden from the screen reader with aria-hidden, but the keyboard can still land on something inside it. The reader user then has focus on something it cannot describe.',
      hiddenFocus);

    var positive = list(doc.querySelectorAll('[tabindex]')).filter(function (el) {
      return Number(el.getAttribute('tabindex')) > 0;
    });
    add('must', 'Tab order forced by numbers',
      'A tabindex above zero pulls something to the front of the tab order, which fights the order of the page and confuses people who tab through it. Use 0, or change the order in the HTML.',
      positive);

    var h1s = list(doc.querySelectorAll('h1'));
    if (h1s.length === 0) {
      /* A pasted fragment has no h1 by definition, so this is only a fault on
         a whole page. Two h1s is a fault either way. */
      if (wholePage) {
        add('must', 'No main heading', 'The page has no h1, so the reader has no title to announce and no way to jump to the top of the content.',
          [doc.documentElement], function () { return 'the page has no h1'; });
      }
    } else if (h1s.length > 1) {
      add('should', 'More than one main heading',
        'There are several h1 headings. One page should have one, so the reader knows what the page is.', h1s);
    }

    var headings = list(doc.querySelectorAll('h1, h2, h3, h4, h5, h6'));
    var skipped = [];
    var previous = 0;
    headings.forEach(function (h) {
      var level = Number(h.tagName.slice(1));
      if (previous && level > previous + 1) skipped.push(h);
      previous = level;
    });
    add('should', 'Heading levels that jump',
      'A heading jumps down more than one level, as in h2 straight to h4. The reader user can miss a whole level when jumping between headings.',
      skipped);

    var vague = list(doc.querySelectorAll('a[href]')).filter(function (a) {
      var text = textOf(a).toLowerCase().replace(/[.!?]$/, '');
      return VAGUE.indexOf(text) !== -1;
    });
    add('should', 'Links that say "here"',
      'A list of links read on their own is useless when several say "here" or "read more". Put the name of the thing in the link.',
      vague);

    var tables = list(doc.querySelectorAll('table')).filter(function (t) {
      return !t.querySelector('th') && t.querySelectorAll('tr').length > 1;
    });
    add('should', 'Tables with no headings',
      'A table with no th cells has nothing for the reader to announce as the column or row name, so the numbers have no meaning.',
      tables);

    var ids = {};
    var duplicates = [];
    list(doc.querySelectorAll('[id]')).forEach(function (el) {
      var id = el.getAttribute('id');
      if (ids[id]) { if (duplicates.indexOf(el) === -1) duplicates.push(el); }
      else ids[id] = true;
    });
    add('should', 'The same id twice',
      'Two things share an id. Anything pointing at that id, a label for example, may attach to the wrong one.',
      duplicates);

    if (wholePage) {
      var lang = doc.documentElement.getAttribute('lang');
      if (!lang) {
        add('must', 'No language set',
          'The page does not say what language it is in, so the reader may speak it with the wrong voice and pronounce everything badly.',
          [doc.documentElement], function () { return 'html has no lang attribute'; });
      }
      var titleNode = doc.querySelector('title');
      if (!titleNode || !textOf(titleNode)) {
        add('must', 'No page title',
          'The title is what the reader announces when the page opens and what the tab is called. Without it the page has no name.',
          [doc.documentElement], function () { return 'head has no title'; });
      }
    }

    return findings;
  }

  function plural(count, one, many) {
    return count + ' ' + (count === 1 ? one : (many || one + 's'));
  }

  function total(findings, severity) {
    return findings.filter(function (f) { return f.severity === severity; })
      .reduce(function (n, f) { return n + f.count; }, 0);
  }

  function render(findings, source) {
    var listNode = document.getElementById('a11y-findings');
    var summary = document.getElementById('a11y-summary');
    if (!listNode) return;
    listNode.textContent = '';

    var must = total(findings, 'must');
    var should = total(findings, 'should');

    if (summary) {
      if (!findings.length) {
        summary.textContent = 'Nothing found in ' + source + '. Every picture has a description, every button and link has words, every box has a label, and the headings run in order.';
      } else {
        summary.textContent = 'In ' + source + ': ' + plural(must, 'thing') + ' that must be fixed, and '
          + plural(should, 'thing') + ' worth fixing. They are listed below, most serious first.';
      }
    }

    findings.forEach(function (finding) {
      var li = document.createElement('li');
      li.className = 'item';
      var heading = document.createElement('h2');
      heading.textContent = finding.title + ' (' + finding.count + ')';
      li.appendChild(heading);
      var detail = document.createElement('p');
      detail.textContent = finding.detail;
      li.appendChild(detail);
      if (finding.examples.length) {
        var examples = document.createElement('ul');
        finding.examples.forEach(function (example) {
          var item = document.createElement('li');
          item.className = 'meta';
          item.textContent = example;
          examples.appendChild(item);
        });
        li.appendChild(examples);
      }
      listNode.appendChild(li);
    });
  }

  /* The status line is the live region, so it says only that the check is done.
     The counts live in the summary under the heading, so a reader does not
     hear the same numbers twice in a row. */
  function announce(findings, source) {
    if (!findings.length) {
      status('Checked ' + source + ' and found nothing wrong.');
      return;
    }
    status('Checked ' + source + '. The findings are below the heading What it found.');
  }

  function setup() {
    var pick = document.getElementById('a11y-page');
    var paste = document.getElementById('a11y-html');
    var go = document.getElementById('a11y-go');
    var summary = document.getElementById('a11y-summary');
    if (!go || !paste) return;

    go.addEventListener('click', function () {
      var pasted = paste.value.trim();
      if (pasted) {
        var doc = new DOMParser().parseFromString(pasted, 'text/html');
        var whole = /<html[\s>]/i.test(pasted) || /<title[\s>]/i.test(pasted);
        var found = checkDocument(doc, whole);
        render(found, 'the HTML you pasted');
        announce(found, 'the HTML you pasted');
        return;
      }

      var page = pick ? pick.value : 'tools.html';
      var name = pick && pick.options[pick.selectedIndex] ? pick.options[pick.selectedIndex].textContent.trim() : page;
      status('Reading ' + name + ' and checking it now.');
      fetch(page, { credentials: 'omit' })
        .then(function (response) {
          if (!response.ok) throw new Error('it answered ' + response.status);
          return response.text();
        })
        .then(function (html) {
          var doc = new DOMParser().parseFromString(html, 'text/html');
          var found = checkDocument(doc, true);
          render(found, name);
          announce(found, name);
        })
        .catch(function (error) {
          if (summary) summary.textContent = '';
          status('That page could not be read, because ' + error.message + '. Choose another page, or paste its HTML in the box.');
        });
    });
  }

  api.onReady(setup);
}());
