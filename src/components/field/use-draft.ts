'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Draft persistence, not offline mode.
 *
 * The app is online. But a driver types gallons and notes standing in the rain
 * with one hand, and a dropped connection or a reload must not throw that away.
 * So form state is mirrored to localStorage on every change and cleared on a
 * successful submit. Nothing here queues a request or replays one later.
 *
 * Signature images are deliberately never passed through this.
 */
export function useDraft<T extends Record<string, unknown>>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [restored, setRestored] = useState(false);
  const storageKey = `waste-ops:draft:${key}`;
  const initialRef = useRef(initial);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as T;
        // Only fields the current form knows about — a stale draft from an
        // older shape must not reintroduce keys that no longer exist.
        const merged = { ...initialRef.current };
        for (const field of Object.keys(initialRef.current) as (keyof T)[]) {
          if (field in parsed) merged[field] = parsed[field] as T[keyof T];
        }
        setValue(merged);
        setRestored(true);
      }
    } catch {
      // A corrupt draft is discarded silently; the form is simply empty.
    }
  }, [storageKey]);

  const update = useCallback(
    (patch: Partial<T>) => {
      setValue((current) => {
        const next = { ...current, ...patch };
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Private browsing or a full quota. The form still works.
        }
        return next;
      });
      setRestored(false);
    },
    [storageKey],
  );

  const clear = useCallback(() => {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Nothing to do — the draft is gone either way once we navigate.
    }
    setRestored(false);
  }, [storageKey]);

  return { value, update, clear, restored };
}
