import { useRecordImpressionsMutation } from "@/redux/api/impressionApi";
import { useRecordViewMutation } from "@/redux/api/postApi";
import { useAppSelector } from "@/redux/hooks";
import { useCallback, useEffect, useRef } from "react";

const sessionViewedVideoPosts = new Set<string>();
const sessionDeepVideoPosts = new Set<string>();

const useVideoViewTracker = (postId: string) => {
  const [recordView] = useRecordViewMutation();
  const [recordImpressions] = useRecordImpressionsMutation();
  const isLoggedIn = useAppSelector((state) => !!state.auth.user);

  // stale closure এড়াতে
  const recordViewRef = useRef(recordView);
  const recordImpressionsRef = useRef(recordImpressions);
  useEffect(() => {
    recordViewRef.current = recordView;
    recordImpressionsRef.current = recordImpressions;
  }, [recordView, recordImpressions]);

  const onProgressUpdate = useCallback(
    (currentTime: number, duration: number) => {
      if (!duration || duration <= 0) return;
      const ratio = currentTime / duration;

      // ১০% দেখলে view
      if (ratio >= 0.1 && !sessionViewedVideoPosts.has(postId)) {
        sessionViewedVideoPosts.add(postId);
        recordViewRef
          .current(postId)
          .unwrap()
          .catch(() => {});
      }

      // অর্ধেক দেখলে deep view
      if (isLoggedIn && ratio >= 0.5 && !sessionDeepVideoPosts.has(postId)) {
        sessionDeepVideoPosts.add(postId);
        recordImpressionsRef.current({
          items: [{ postId, dwellMs: 0, watchRatio: ratio }],
        });
      }
    },
    [postId, isLoggedIn],
  );

  return { onProgressUpdate };
};

export default useVideoViewTracker;
