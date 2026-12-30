"use client";

import { useEffect } from "react";
import { isNativeApp } from "@/lib/native";

/**
 * Only does anything inside the Sewa phone apps: closes the app's own splash
 * screen once the page is ready, and keeps the phone's status bar in step
 * with light and dark mode. Renders nothing.
 */
export function NativeBridge() {
  useEffect(() => {
    if (!isNativeApp()) return;
    let observer: MutationObserver | null = null;
    let cancelled = false;
    (async () => {
      const [{ SplashScreen }, { StatusBar, Style }] = await Promise.all([
        import("@capacitor/splash-screen"),
        import("@capacitor/status-bar"),
      ]);
      if (cancelled) return;
      SplashScreen.hide().catch(() => undefined);
      const paint = () => {
        const dark = document.documentElement.classList.contains("dark");
        // Style.Dark means light icons, for a dark background.
        StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => undefined);
        StatusBar.setBackgroundColor({ color: dark ? "#000000" : "#ffffff" }).catch(() => undefined);
      };
      paint();
      observer = new MutationObserver(paint);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, []);
  return null;
}
