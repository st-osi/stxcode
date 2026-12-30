/* @refresh reload */
import { render } from "solid-js/web";
import App from "./App.tsx";
import "./index.css";
import { initInstallPrompt } from "./ui/install.ts";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Root element #root not found");
}

initInstallPrompt();

render(() => <App />, root);

// Register the offline service worker in production builds (generated into dist/sw.js).
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Registration can fail (private mode, old browser) — the app still works online.
    });
  });
}
