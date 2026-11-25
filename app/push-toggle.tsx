"use client";

import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { PermissionHelp } from "@/app/ui/states/permission-help";

export type PushToggleText = {
  enable: string; disable: string; on: string; working: string; denied: string;
  unsupported: string; installFirst: string; failed: string;
};

/** Resolves when the registration has an active worker; rejects after 15 s so the UI never hangs. */
function activated(registration: ServiceWorkerRegistration): Promise<void> {
  if (registration.active) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const worker = registration.installing ?? registration.waiting;
    if (!worker) { reject(new Error("no worker")); return; }
    const timer = setTimeout(() => reject(new Error("timeout")), 15_000);
    worker.addEventListener("statechange", () => {
      if (worker.state === "activated") { clearTimeout(timer); resolve(); }
      else if (worker.state === "redundant") { clearTimeout(timer); reject(new Error("redundant")); }
    });
  });
}

/**
 * Turns push notifications on/off for this device. Permission is asked only from the button tap.
 * Renders nothing when push is switched off by the administrator or not configured.
 */
/** `className` is kept so existing callers still compile; the Astryx layout ignores it. */
export default function PushToggle({ scope, script, text, language = "en" }: { scope: "/companion/" | "/dashboard/"; script: string; text: PushToggleText; className?: string; language?: "en" | "my" }) {
  const [publicKey, setPublicKey] = useState("");
  const [state, setState] = useState<"loading" | "off" | "on" | "working">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const response = await fetch("/api/push/subscription", { cache: "no-store" });
        const config = await response.json();
        if (!active || !config.enabled || typeof config.publicKey !== "string") return;
        setPublicKey(config.publicKey);
        const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration(scope) : undefined;
        const existing = await registration?.pushManager.getSubscription();
        if (active) setState(existing ? "on" : "off");
      } catch { /* hidden when unavailable */ }
    }
    void init();
    return () => { active = false; };
  }, [scope]);

  if (!publicKey || state === "loading") return null;

  const supported = typeof window !== "undefined" && window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const ios = typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

  async function enable() {
    if (!supported) { setMessage(text.unsupported); return; }
    if (ios && !standalone) { setMessage(text.installFirst); return; }
    setState("working");
    setMessage("");
    try {
      // Ask directly from the tap, before any other await, as browsers require.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState("off"); setMessage(text.denied); return; }
      const registration = await navigator.serviceWorker.register(script, { scope });
      // Wait for THIS registration to activate. (navigator.serviceWorker.ready only resolves for a
      // worker controlling the current page, and /dashboard is outside the /dashboard/ scope.)
      await activated(registration);
      const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), char => char.charCodeAt(0));
      let subscription = await registration.pushManager.getSubscription();
      const current = subscription?.options.applicationServerKey;
      if (subscription && current && Array.from(new Uint8Array(current)).join() !== Array.from(key).join()) {
        await subscription.unsubscribe(); // key changed on the server
        subscription = null;
      }
      subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const response = await fetch("/api/push/subscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(subscription.toJSON()) });
      if (!response.ok) throw new Error();
      setState("on");
      setMessage(text.on);
    } catch {
      setState("off");
      setMessage(text.failed);
    }
  }

  async function disable() {
    setState("working");
    setMessage("");
    try {
      const registration = await navigator.serviceWorker.getRegistration(scope);
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await fetch("/api/push/subscription", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: subscription.endpoint }) });
        await subscription.unsubscribe();
      }
      setState("off");
    } catch {
      setState("on");
      setMessage(text.failed);
    }
  }

  return (
    <VStack gap={3} data-push-toggle hAlign="start">
      {state === "on"
        ? <Button size="lg" label={text.disable} onClick={() => void disable()} />
        : <Button size="lg" label={text.enable} isLoading={state === "working"} onClick={() => void enable()} />}
      {message && <Text role="status" aria-live="polite" color="secondary">{message}</Text>}
      {message === text.denied && <PermissionHelp kind="notifications" language={language} />}
    </VStack>
  );
}
