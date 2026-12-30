import { useCallback, useSyncExternalStore } from "react";

export interface FeedVideoStore {
  subscribe: (listener: () => void) => () => void;
  set: (playingId: string | null, nearIds: Set<string>) => void;
  isPlaying: (id: string) => boolean;
  isNear: (id: string) => boolean;
}

export function createFeedVideoStore(): FeedVideoStore {
  let playing: string | null = null;
  let near = new Set<string>();
  const listeners = new Set<() => void>();

  return {
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (nextPlaying, nextNear) => {
      const sameNear =
        near.size === nextNear.size &&
        [...nextNear].every((id) => near.has(id));
      if (playing === nextPlaying && sameNear) return;
      playing = nextPlaying;
      near = nextNear;
      listeners.forEach((l) => l());
    },
    isPlaying: (id) => playing === id,
    isNear: (id) => near.has(id),
  };
}

export function useFeedVideoState(store: FeedVideoStore, id: string) {
  const isVisible = useSyncExternalStore(
    store.subscribe,
    useCallback(() => store.isPlaying(id), [store, id]),
  );
  const isNear = useSyncExternalStore(
    store.subscribe,
    useCallback(() => store.isNear(id), [store, id]),
  );
  return { isVisible, isNear };
}
