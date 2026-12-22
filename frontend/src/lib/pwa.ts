import { useEffect, useState } from "react";

export function isStandalone(): boolean {
  try {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
}

// Chrome, Firefox, Edge and in-app browsers (Instagram, TikTok, Gmail…) on iOS.
// The install clips show Safari, so these users are sent to Safari first.
export function isIosSafari(): boolean {
  if (!isIos()) return false;
  return !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|YaBrowser|GSA\/|FBAN|FBAV|Instagram|Snapchat|musical_ly|BytedanceWebview|LinkedInApp|Line\/|Twitter|GmailApp|; wv\)/i.test(
    navigator.userAgent,
  );
}

export type InstallEvent = Event & { prompt: () => Promise<void> };

function deferredInstall(): InstallEvent | null {
  return (window as unknown as { deferredInstallPrompt?: InstallEvent }).deferredInstallPrompt ?? null;
}

// The browser's one-click install prompt (Android/desktop Chromium), captured in
// main.tsx on beforeinstallprompt. Null until the browser offers it.
export function useInstallPrompt(): { prompt: InstallEvent | null; installed: boolean } {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setPrompt(deferredInstall());
    const onReady = () => setPrompt(deferredInstall());
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("studily:install-ready", onReady);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("studily:install-ready", onReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return { prompt, installed };
}
