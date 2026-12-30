import { createSignal } from "solid-js";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform?: string }>;
};

const [promptEvent, setPromptEvent] = createSignal<InstallPromptEvent | null>(null);
const [installed, setInstalled] = createSignal(false);

let started = false;

/** Listen for the browser's "you can install this app" signal. */
export function initInstallPrompt(): void {
  if (started || typeof window === "undefined") return;
  started = true;

  if (window.matchMedia?.("(display-mode: standalone)").matches) {
    setInstalled(true);
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    setPromptEvent(e as InstallPromptEvent);
  });

  window.addEventListener("appinstalled", () => {
    setInstalled(true);
    setPromptEvent(null);
  });
}

export const canInstall = () => promptEvent() !== null && !installed();

export async function promptInstall(): Promise<void> {
  const ev = promptEvent();
  if (!ev) return;
  try {
    await ev.prompt();
    await ev.userChoice;
  } catch {
    // ignore: browser dismissed or unsupported
  }
  setPromptEvent(null);
}
