import { createSignal } from "solid-js";

/**
 * PWA update flow:
 * - sw.js is generated per build with a content-hash cache name.
 * - A new worker installs in the background and waits (no auto skipWaiting).
 * - We show "Update now"; tapping it activates the new worker, which purges the
 *   old caches and reloads the page once. Profiles/progress (IndexedDB) are untouched.
 */

const [updateReady, setUpdateReady] = createSignal(false);
export const isUpdateReady = updateReady;

let registration: ServiceWorkerRegistration | null = null;
let applying = false;
let started = false;

function watchWorker(worker: ServiceWorker | null | undefined) {
  if (!worker) return;
  worker.addEventListener("statechange", () => {
    if (worker.state === "installed" && navigator.serviceWorker.controller) {
      // New version fully precached while the old one is still in control.
      setUpdateReady(true);
    }
  });
}

export function initServiceWorkerUpdates(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;

  // Only reload when the user tapped "Update now" and the new worker took over.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!applying) return;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .then((reg) => {
        registration = reg;

        if (reg.waiting && navigator.serviceWorker.controller) {
          setUpdateReady(true);
        }
        watchWorker(reg.installing);
        reg.addEventListener("updatefound", () => {
          watchWorker(reg.installing);
        });

        const check = () => {
          if (navigator.onLine) reg.update().catch(() => {});
        };
        // Installed PWAs often stay open for days: re-check when the app comes
        // back to the foreground, when the network returns, and periodically.
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") check();
        });
        window.addEventListener("online", check);
        window.setInterval(check, 30 * 60 * 1000);
      })
      .catch(() => {
        // Registration can fail (private mode, unsupported) — app still works online.
      });
  });
}

export function applyUpdate(): void {
  applying = true;
  const waiting = registration?.waiting;
  if (waiting) {
    waiting.postMessage({ type: "SKIP_WAITING" });
    // Safety net: if controllerchange never fires, reload anyway.
    window.setTimeout(() => window.location.reload(), 1500);
  } else {
    window.location.reload();
  }
}
