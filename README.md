# For Laiba

A birthday page. No build step: these files are the whole site.

## Before you send it

Open `config.js` and change `testMode: true` to `testMode: false`.
That turns on the real countdown to midnight on 1 January 2027 (Pakistan time) and removes the Skip button.

Her name, your name, the photo lines, the letter and the hidden petal message are all in `config.js` too.

## Try it on a computer

The page has to be served, not double-clicked: run `npx serve` in this folder.

## Files

- `config.js` – all the words and settings
- `app.js` – the order of the story
- `gift.js`, `cake.js`, `bouquet.js`, `garden.js` – the scenes
- `languages.js`, `letters.png` – "I love you" in 100 languages
- `petals.js` – her portrait as petals
- `song.mp3`, `birthday.mp3` – the music, composed for this page (the birthday tune is the traditional melody)
- `three.js` – the Three.js 3D library (MIT licence)
