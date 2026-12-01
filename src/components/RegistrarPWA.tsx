"use client";
import { useEffect } from "react";

/** Registers the PWA service worker only in production over HTTPS/localhost. */
export function RegistrarPWA() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV !== "production") return;
    if (location.protocol !== "https:" && location.hostname !== "localhost") return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // PWA is progressive enhancement: failure must never break the site.
    });
  }, []);
  return null;
}
