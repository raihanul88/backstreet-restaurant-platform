"use client";

import { useEffect, useRef, useState } from "react";
import { API_BASE } from "./api";

/** Subscribe to the staff Server-Sent Events stream; calls onEvent for every server event. */
export function useServerEvents(onEvent: (type: string, data: unknown) => void, enabled = true) {
  const cb = useRef(onEvent);
  useEffect(() => {
    cb.current = onEvent;
  });
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const es = new EventSource(API_BASE + "/events", { withCredentials: true });
    const types = ["order.created", "order.updated", "request.created", "request.done", "menu.updated"];
    const handler = (e: MessageEvent) => {
      let data: unknown = null;
      try {
        data = JSON.parse(e.data)?.data ?? null;
      } catch {}
      cb.current(e.type, data);
    };
    types.forEach((t) => es.addEventListener(t, handler as EventListener));
    es.addEventListener("ready", () => setConnected(true));
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, [enabled]);
  return connected;
}

/** Re-render every `ms` so "x min ago" labels stay fresh. */
export function useTick(ms = 30000) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
}

/** localStorage-backed state (SSR-safe). */
export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const loaded = useRef(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from storage after mount
      if (raw != null) setValue(JSON.parse(raw));
    } catch {}
    loaded.current = true;
  }, [key]);
  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue] as const;
}

/** Short beep for new orders on staff screens (no audio file needed). */
export function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    o.start();
    o.stop(ctx.currentTime + 0.35);
  } catch {}
}
