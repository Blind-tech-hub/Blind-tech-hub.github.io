/* Blind Tech Hub: the profile page.
   Reads the account the browser kept at sign-in. Nothing is fetched. */
(function () {
  'use strict';

  var STORE = 'bth-account';
  var TERMS = 'bth-terms';

  function read(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }

  function start() {
    var body = document.getElementById('profile-body');
    var status = document.getElementById('profile-status');
    if (!body) return;

    var who = null;
    try { who = JSON.parse(read(STORE) || 'null'); } catch (e) { who = null; }

    if (!who || !who.email) {
      body.textContent = '';
      var empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = 'You are not signed in on this browser. Open any page of the site to sign in.';
      body.appendChild(empty);
      return;
    }

    body.textContent = '';
    var list = document.createElement('dl');
    list.className = 'facts';

    function row(term, value, isNode) {
      var dt = document.createElement('dt');
      dt.textContent = term;
      var dd = document.createElement('dd');
      if (isNode) dd.appendChild(value);
      else dd.textContent = value;
      list.appendChild(dt);
      list.appendChild(dd);
    }

    row('Name', who.name || 'Google did not send a name');
    row('Email address', who.email);
    if (who.picture) {
      var picture = document.createElement('img');
      picture.src = who.picture;
      picture.alt = 'The profile picture Google holds for ' + (who.name || who.email);
      picture.className = 'profile-picture';
      picture.width = 96;
      picture.height = 96;
      row('Picture', picture, true);
    } else {
      row('Picture', 'Google did not send a picture');
    }
    if (who.at) {
      var when = new Date(who.at);
      if (!isNaN(when.getTime())) row('Signed in on this browser', when.toLocaleString());
    }
    var terms = read(TERMS);
    if (terms) row('Terms accepted', terms);
    body.appendChild(list);

    var out = document.createElement('p');
    out.className = 'actions';
    var button = document.createElement('button');
    button.type = 'button';
    button.id = 'profile-signout';
    button.textContent = 'Sign out';
    out.appendChild(button);
    body.appendChild(out);

    button.addEventListener('click', function () {
      try { window.localStorage.removeItem(STORE); } catch (e) {}
      if (status) status.textContent = 'Signed out. The details are gone from this browser.';
      body.textContent = '';
      var done = document.createElement('p');
      done.className = 'empty';
      done.textContent = 'You are signed out. Open any page of the site to sign in again.';
      body.appendChild(done);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
