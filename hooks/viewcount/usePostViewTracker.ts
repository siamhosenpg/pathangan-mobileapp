import { useRecordImpressionsMutation } from "@/redux/api/impressionApi";
import { useRecordViewMutation } from "@/redux/api/postApi";
import { useAppSelector } from "@/redux/hooks";
import { useCallback, useEffect, useRef } from "react";

const VIEW_MS = 3000;
const DEEP_VIEW_MS = 15000;

const sessionViewedPosts = new Set<string>();
const sessionDeepViewedPosts = new Set<string>();

type Timers = Record<string, ReturnType<typeof setTimeout>>;

const clearHidden = (timers: Timers, visibleIds: Set<string>) => {
  for (const postId of Object.keys(timers)) {
    if (!visibleIds.has(postId)) {
      clearTimeout(timers[postId]);
      delete timers[postId];
    }
  }
};

const usePostViewTracker = () => {
  const viewTimers = useRef<Timers>({});
  const deepTimers = useRef<Timers>({});
  const [recordView] = useRecordViewMutation();
  const [recordImpressions] = useRecordImpressionsMutation();
  const isLoggedIn = useAppSelector((state) => !!state.auth.user);

  const onViewableItemsChanged = useCallback(
    ({
      viewableItems,
    }: {
      viewableItems: Array<{
        item: { _id: string; content?: { type?: string } };
        isViewable: boolean;
        index: number | null;
      }>;
    }) => {
      const visible = viewableItems.filter((v) => v.isViewable);
      const visibleIds = new Set(visible.map((v) => v.item._id));

      clearHidden(viewTimers.current, visibleIds);
      clearHidden(deepTimers.current, visibleIds);

      visible.forEach(({ item }) => {
        const postId = item._id;

        // video আলাদা hook-এ
        if (item.content?.type === "video") return;

        if (!sessionViewedPosts.has(postId) && !viewTimers.current[postId]) {
          viewTimers.current[postId] = setTimeout(() => {
            sessionViewedPosts.add(postId);
            recordView(postId)
              .unwrap()
              .catch(() => {});
            delete viewTimers.current[postId];
          }, VIEW_MS);
        }

        if (
          isLoggedIn &&
          !sessionDeepViewedPosts.has(postId) &&
          !deepTimers.current[postId]
        ) {
          deepTimers.current[postId] = setTimeout(() => {
            sessionDeepViewedPosts.add(postId);
            recordImpressions({
              items: [{ postId, dwellMs: DEEP_VIEW_MS }],
            });
            delete deepTimers.current[postId];
          }, DEEP_VIEW_MS);
        }
      });
    },
    [recordView, recordImpressions, isLoggedIn],
  );

  const clearAllTimers = useCallback(() => {
    Object.values(viewTimers.current).forEach(clearTimeout);
    Object.values(deepTimers.current).forEach(clearTimeout);
    viewTimers.current = {};
    deepTimers.current = {};
  }, []);

  useEffect(() => clearAllTimers, [clearAllTimers]);

  return { onViewableItemsChanged, clearAllTimers };
};

export default usePostViewTracker;
