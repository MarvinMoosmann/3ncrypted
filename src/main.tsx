import { render } from "preact";
import { App } from "./ui/App";
import "./styles.css";

render(<App />, document.getElementById("app")!);

// Offline support for the hosted web version only (not for the desktop app or
// the single-file build, which are offline by nature).
if (__BUILD_MODE__ === "production" && "serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* offline support is optional */
    });
  });
}
