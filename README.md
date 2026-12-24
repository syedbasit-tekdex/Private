# For Laiba

A birthday page. No build step: these files are the whole site.

## Before you send it

Open `config.js` and change `testMode: true` to `testMode: false`.
That turns on the real countdown to midnight on 1 January 2027 (Pakistan time) and removes the Skip button.

Her name, your name, the photo lines, the letter and the hidden petal message are all in `config.js` too.

## Try it on a computer

The page has to be served, not double-clicked: run `npx serve` in this folder.

## Files

- `index.html` – the page
- `config.js` – all the words and settings
- `css/` – `style.css` for the look, `fonts.css` for the fonts
- `js/app.js` – the order of the story
- `js/engine.js` – shared drawing helpers
- `js/languages.js`, `assets/images/letters.png` – "I love you" in 100 languages
- `js/petals.js` – her portrait as petals
- `js/scenes/` – the scenes: `gift.js`, `cake.js`, `bouquet.js`, `garden.js`
- `js/vendor/three.js` – the Three.js 3D library (MIT licence)
- `assets/photos/` – the photos named in `config.js`
- `assets/audio/` – `song.mp3` and `birthday.mp3`, composed for this page (the birthday tune is the traditional melody)
