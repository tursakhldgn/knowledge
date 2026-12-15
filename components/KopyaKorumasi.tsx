"use client";

import { useEffect } from "react";

const DUZENLENEBILIR = "input, textarea, [contenteditable=''], [contenteditable='true']";
const duzenlenebilir = (n: EventTarget | Node | null) => {
  const el = n instanceof Element ? n : n instanceof Node ? n.parentElement : null;
  return !!el?.closest(DUZENLENEBILIR);
};

// The CSS in globals.css already makes text unselectable. These handlers cover what CSS misses:
// select-all shortcuts, selections started by older browsers, and the copy/cut commands themselves.
// Text fields keep working normally. This keeps casual copying out; it cannot stop someone who reads
// the page source, so nothing secret should depend on it.
export default function KopyaKorumasi() {
  useEffect(() => {
    const kopya = (e: ClipboardEvent) => { if (!duzenlenebilir(document.activeElement)) e.preventDefault(); };
    const secim = (e: Event) => { if (!duzenlenebilir(e.target)) e.preventDefault(); };
    document.addEventListener("copy", kopya);
    document.addEventListener("cut", kopya);
    document.addEventListener("selectstart", secim);
    return () => {
      document.removeEventListener("copy", kopya);
      document.removeEventListener("cut", kopya);
      document.removeEventListener("selectstart", secim);
    };
  }, []);
  return null;
}
