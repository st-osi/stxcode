/* @refresh reload */
import { render } from "solid-js/web";
import App from "./App.tsx";
import "./index.css";
import { initInstallPrompt } from "./ui/install.ts";
import { initServiceWorkerUpdates } from "./ui/update.ts";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Root element #root not found");
}

initInstallPrompt();
initServiceWorkerUpdates();

render(() => <App />, root);
