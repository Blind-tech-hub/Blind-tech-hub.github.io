# Blind Tech Hub website

The official website of Blind Tech Hub: Android apps for blind and low vision users,
built by Mezab Ali.

Live at <https://blind-tech-hub.github.io/>

Everything here is plain HTML, CSS and JavaScript, served by GitHub Pages straight
from this repository. There is no server, no framework, no package manager and no
build step to install. What is in the repository is exactly what is served.

## What is here

| Path | What it is |
| --- | --- |
| `index.html` | Home page |
| `apps.html` | All apps, in one list |
| `app-*.html` | One page per app: what it does, who it is for, version, size, package name, download |
| `install.html` | How to install an APK from a browser, and what to do when Android refuses |
| `tutorials.html` | Eight full step by step tutorials, each with an index link at the top of the page |
| `tools.html` | Sixteen tools that run in the browser: clean text, count words, change case, find and replace, read text aloud, contrast check, keyboard help, lock text with a passphrase, make a tune, text to audio, make a password, make a QR code, shorten a link, braille, numbers to words, date and age |
| `about.html`, `contact.html`, `search.html`, `404.html` | The rest of the site |
| `style.css` | All the styling: one type scale, one spacing scale, large text and dark mode |
| `site.js` | The core every page loads: the reading options, the site search and the private visitor counter |
| `tool-*.js` | One small file per tool page (for example `tool-qr.js`), loaded only by the page that runs it. `tool-text.js` holds the six text tools that share code |
| `qr.js` | The QR code encoder, written for this site, loaded only by the QR tool page |
| `search-index.js` | The list the site search reads, loaded only by the search page |
| `apps.json` | The list of apps: name, version, package, size, and the words used on the cards and pages |
| `sitemap.xml`, `robots.txt` | For search engines |
| `*.apk` | The app builds themselves, the same files the download buttons serve |

## The reading options

Every page carries the same four buttons at the top: **Increase font size**, **Decrease
font size**, **Normal text size** and **Dark mode**. They are hidden until JavaScript
switches them on, and the choice is remembered in `localStorage` (`bth-text`, `bth-dark`).
Nothing else on the site needs JavaScript.

The site does not read pages aloud. There is a separate tool page that reads text you
paste into it (`tool-read-aloud.html`), which is a different thing and is not part of the
reading options.

## Page weight

The site is read on phones on mobile data, often with a screen reader running, so every
page is kept small and each page loads only the JavaScript it uses:

- Every page loads `site.js`, one stylesheet and nothing else. The stylesheet is the only
  thing that blocks the first paint.
- The search page also loads `search-index.js`. The QR tool page also loads `qr.js`.
- A tool page loads `site.js` plus exactly one `tool-*.js`.
- No page loads `search-index.js`, `qr.js` or a tool file it has no use for.
- There are no web fonts and no images in the page layout: the banner is a coloured band
  with the site name on it, drawn with CSS. `og-image.png` is only used by social previews,
  never by the page itself.
- The visitor counter waits until the page has loaded and the browser is idle, so it never
  competes with the page for bandwidth.

Measured on 23 December 2026, phone-sized window, 400 kbit/s link with 150 ms latency and
4x slower CPU, gzipped like GitHub Pages, three runs, median:

| Page | Before | After |
| --- | --- | --- |
| Home | 24.8 KB, 1.04 s | 8.8 KB, 0.60 s |
| Apps | 22.1 KB, 0.86 s | 8.6 KB, 0.60 s |
| Tutorials | 37.0 KB, 1.06 s | 21.0 KB, 0.72 s |
| Count words tool | 28.4 KB, 1.13 s | 11.7 KB, 0.78 s |
| Search | 24.9 KB, 1.04 s | 10.9 KB, 0.76 s |

If a page ever gets slow again, the cause is almost always a script added to every page
instead of to the page that needs it.

## The tutorials page

`tutorials.html` is hand-written HTML, not generated. Each tutorial is a `<section>` with
its own `id`, an `h2`, and subsections at `h3`: what you need, the numbered steps, what
you should hear or feel, and what to do when it goes wrong. The index at the top of the
page is a `<nav>` of links to those ids, and each tutorial ends with a link back to it.
When you add a tutorial, add it in all three places: the index, the section, and the back
link.

## How the pages are generated

Most pages are written by hand and can be edited directly.

Two things are generated, so that the page and the file can never disagree:

- **The app cards** on `index.html` and `apps.html`, the **app pages** (`app-*.html`),
  the apps page heading and count, the descriptions in the page head, and the app
  entries in `search-index.js` all come from `apps.json`. The places the cards go are
  marked in the HTML with `<!-- bth:cards start -->` and `<!-- bth:cards end -->`.
- **The editable words** on the home, about, contact, tutorials and Jieshuo pages carry
  `data-edit="..."` and `data-edit-label="..."` attributes. Only the text inside those
  elements is ever changed; the markup around it is left alone.

The app cards and app pages were generated by a small browser tool that is no longer
published; the pages it produced are committed here as plain HTML, and `apps.json` is the
record of each app's facts.

## How changes are made

Edit the files and push. Every page is plain HTML and can be edited directly; if you change
`apps.json`, change the cards and the app page to match, because nothing rebuilds them now.

There is no password and no admin page. Nothing on this site writes to it except a person
editing these files.

## Advertising (switched off)

The site is ready to carry ads and carries none today. The switch is one object at the top
of the ads section in `site.js`:

```js
var ADS = {
  enabled: false,   // the switch
  client: '',       // ca-pub-... from AdSense
  slot: '',         // the data-ad-slot number of the responsive ad unit
  skip: ['404.html', 'stats.html', 'rules.html', 'search.html']
};
```

While `enabled` is false nothing else runs: no ad script is fetched, no container is added,
and every page reads exactly as it did before ads existed. To switch them on, put the
publisher ID and the ad unit number in, set `enabled` to true, and commit.

What the ad does when it is on:

- One region per page. On a screen narrower than 64rem it sits after `</main>` and before the
  footer; from 64rem up it becomes a left-hand column beside the content, 17.5rem wide, with
  the width reserved whether or not an ad has loaded. Never inside the text, never between a
  heading and its paragraph, never above the page's own heading.
- The document order does not change for the wide layout: the content is first and the ad
  second, so a screen reader reads the page and reaches the ad afterwards, and the ad adds no
  tab stop of its own.
- The label is a real heading, `Advertisement`, so a screen reader can find it by heading
  navigation and skip past it the same way.
- Nothing sticky, floating, pop-up, interstitial or auto-playing, and no focus trap. It
  scrolls with the page like any other block.
- `.ad-slot` in `style.css` reserves the height, so the page does not move when the ad
  loads. If the ad script fails, the region is removed rather than left as an empty box.
- Pages listed in `ADS.skip` never carry one: the 404 page, the visitor counter, the
  redirect and the search results.

### Turning ads on, in order

1. AdSense account: sign up at <https://adsense.google.com/> with the Google account that
   should be paid, and give the payment and tax details. That step is a person's, not a
   script's.
2. Add the site in AdSense (Sites, then add `blind-tech-hub.github.io`) and wait for review.
   Approval is Google's decision, not a formality.
3. When AdSense shows the publisher ID, add `ads.txt` at the root of this repository, one
   line, with that ID in place of the zeros:

   ```
   google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0
   ```

   It is also the simplest way to prove the site is yours, and it stops anyone else
   claiming the site's ad space.
4. Make one ad unit in AdSense (display, responsive) and take its number.
5. Put the publisher ID and that number into `ADS` in `site.js`, set `enabled: true`, and
   change the "switched off today" wording on the privacy and cookies pages. One commit.
6. For readers in the EEA, the UK and Switzerland, Google requires a consent message set up
   in AdSense under Privacy and messaging. Do that before ads run there.

The privacy page and the cookies page both describe advertising and both say plainly that
it is switched off today. Flipping the switch means changing that wording in the same
commit, and that is the whole of the change: two sentences on each page.

## Running it locally

There is nothing to install. Clone the repository and open `index.html`, or serve the
folder so that relative paths and `fetch` behave exactly as they do live:

```sh
git clone https://github.com/Blind-tech-hub/Blind-tech-hub.github.io.git
cd Blind-tech-hub.github.io
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. Any static file server works; no build step runs.

## What is not in this repository

- **No analytics, no cookies and no tracking of the site's own, and no third party requests
  of its own** from any page. The tools run in the browser, apart from text to audio and
  the link shortener, which send what you give them to the FileSaathi bot described on the
  tools page. Ads are switched off; when they are on, Google's ad code is the one other
  third party a page loads.
- **The FileSaathi bot is not here.** It is a separate service at
  <https://filesaathi-bot.vercel.app> that speaks text with Microsoft voices and shortens
  links. The site only calls it, and the tools say so on the page.
- **The Android app source code is not here.** Only the built APK files are, so that the
  download buttons serve exactly the build described on the page.
- **No secrets.** There are no tokens, keys or passwords in this repository. The admin page's token exists only in the browser of whoever is using it.

## Use of this code

This repository is published only so that GitHub Pages can serve the site. It is
visible, not open source: no permission is granted to reuse, copy or redistribute any
part of it. The apps themselves, and their names, belong to Mezab Ali.
