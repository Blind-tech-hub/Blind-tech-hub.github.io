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
| `tutorials.html` | Step by step guides |
| `jieshuo.html` | Where to get Jieshuo, and how these apps work with it |
| `tools.html` | Thirteen tools that run in the browser: clean text, count words, change case, find and replace, read text aloud, contrast check, lock text with a passphrase, make a tune, text to audio, make a password, make a QR code, shorten a link |
| `about.html`, `contact.html`, `search.html`, `404.html` | The rest of the site |
| `style.css` | All the styling, including the large text and dark mode options |
| `site.js` | The reading toolbar, the search, and the tools |
| `qr.js` | The QR code encoder used by the tools page, written for this site |
| `search-index.js` | The list the site search reads |
| `apps.json` | The list of apps: name, version, package, size, and the words used on the cards and pages |
| `sitemap.xml`, `robots.txt` | For search engines |
| `*.apk` | The app builds themselves, the same files the download buttons serve |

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

The generator lives in the admin repository, in `build.js`:
<https://github.com/Blind-tech-hub/site-admin>

## How changes are made

There are two ways, and both end in one commit to this repository:

1. **Through the admin page** at <https://blind-tech-hub.github.io/site-admin/>. It reads
   this repository through the GitHub API, builds the changed pages in the browser with
   `build.js`, and sends everything as a single commit: the app record, its page, the
   cards, the search index and, when an app is added, the APK itself. Version, package
   name and size are read out of the APK in the browser, never typed.
2. **By editing the files** and pushing, which is what a contributor would do. If you
   change `apps.json` by hand, the generated parts will be rebuilt the next time an app
   is saved through the admin page.

The admin page holds no password and no key. It asks for a GitHub token, keeps it in
that browser's local storage, and sends it only to `api.github.com`.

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

- **No analytics, no cookies, no tracking, and no third party requests** from any page.
  The tools run in the browser, apart from text to audio and the link shortener, which
  send what you give them to the FileSaathi bot described on the tools page.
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
