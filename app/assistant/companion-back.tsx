"use client";

// The companion shell's back arrow (app bar on tablets and phones, page header on laptops) is set by the screen that
// is on an inner level (a game topic, a lesson, a message thread). Rendering <CompanionBack/> registers it; unmounting
// clears it. It lives in its own component so screens add no hooks of their own.
import { useEffect, useRef, useSyncExternalStore } from "react";

/** `title` replaces the shell's screen title (an inner screen names itself, e.g. the game topic). `mobileOnly`: the laptop
 *  layout shows the list beside the detail, so it needs no back arrow or page header there. */
export type CompanionBackAction = { label: string; onClick: () => void; title?: string; mobileOnly?: boolean } | null;

let current: CompanionBackAction = null;
const listeners = new Set<() => void>();
function set(next: CompanionBackAction) { current = next; listeners.forEach(listener => listener()); }
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** The registered back action, or null on a main screen. Used by the shell. */
export function useCompanionBackValue(): CompanionBackAction {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

export default function CompanionBack({ label, onClick, title, mobileOnly }: { label: string; onClick: () => void; title?: string; mobileOnly?: boolean }) {
  const latest = useRef(onClick);
  useEffect(() => { latest.current = onClick; });
  useEffect(() => { set({ label, title, mobileOnly, onClick: () => latest.current() }); return () => set(null); }, [label, title, mobileOnly]);
  return null;
}
