// Copies the on-device OCR files from node_modules to public/ocr, so they are served
// from our own site and never from a third party. Runs after npm install and before build.
import { copyFileSync, mkdirSync } from "node:fs";

const hedef = "public/ocr";
mkdirSync(hedef, { recursive: true });
for (const yol of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "@tesseract.js-data/tur/4.0.0_best_int/tur.traineddata.gz",
]) copyFileSync(`node_modules/${yol}`, `${hedef}/${yol.split("/").pop()}`);
