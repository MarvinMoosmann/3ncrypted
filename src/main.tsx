import { render } from "preact";
import { App } from "./ui/App";
import "./styles.css";

const root = document.getElementById("app")!;
if (!window.isSecureContext || !globalThis.crypto?.subtle) {
  // WebCrypto is only available in secure contexts (https, localhost, file://, desktop app).
  root.textContent =
    "3ncrypted needs a secure context (https:// or a local file). / 3ncrypted benötigt eine sichere Verbindung (https:// oder lokale Datei).";
} else {
  render(<App />, root);
}

// Offline support for the hosted web version only (not for the desktop app or
// the single-file build, which are offline by nature).
if (__BUILD_MODE__ === "production" && "serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* offline support is optional */
    });
  });
}
