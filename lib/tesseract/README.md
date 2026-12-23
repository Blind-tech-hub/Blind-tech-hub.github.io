# tesseract.js, kept here

- Files: `tesseract.min.js`, `worker.min.js`, `tesseract-core-simd-lstm.wasm.js`, `eng.traineddata.gz`, and two licence files.
- Versions: tesseract.js 5.1.1 (with its matching worker), tesseract.js-core 5.1.1, LSTM-only SIMD build, and the `eng` model from tessdata_fast 4.0.0.
- Licences: tesseract.js and tesseract.js-core are Apache License 2.0; the tessdata_fast models are Apache License 2.0. The full texts are `LICENSE-tesseract.js` and `LICENSE-tessdata_fast` in this folder, as the licences require.
- Sources: the naptha/tesseract.js project (npm tesseract.js and tesseract.js-core), and the tesseract-ocr/tessdata_fast models.
- Why here: the photo to text tool reads pictures on the reader's own phone. Keeping the reader here means it comes from this site and no one else's server, and the tool never asks a third party for anything.
- Sizes: `tesseract.min.js` 65 KB, `worker.min.js` 121 KB, `tesseract-core-simd-lstm.wasm.js` 3.9 MB, `eng.traineddata.gz` 2.0 MB. About 6.1 MB in all, downloaded only when someone chooses to read a photo, and cached by the phone after that.
- The LSTM-only SIMD core is the lean build. It needs a browser with WebAssembly SIMD, which Chrome on Android has had since version 91; on anything older the tool says so instead of failing silently.
- To update: replace all four files with the same version, keep the versions in this note, and replace both licence files with that version's licence.
