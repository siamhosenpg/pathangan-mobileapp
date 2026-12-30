import ErrorState from "@/components/error/ErrorState";
import CourseCardFeed from "@/components/ui/card/course/CourseCardFeed";
import Postcard from "@/components/ui/card/postcard/Postcard";
import PostCardSkeleton from "@/components/ui/card/postcard/PostCardSkeleton";
import QuestionCard from "@/components/ui/card/questioncard/QuestionCard";
import PullRefreshLoader from "@/components/ui/Loader/PullRefreshLoader";
import UploadProgressBar from "@/components/ui/upload/UploadProgressBar";
import {
  createFeedVideoStore,
  useFeedVideoState,
  type FeedVideoStore,
} from "@/hooks/feed/feedVideoStore";
import usePostViewTracker from "@/hooks/viewcount/usePostViewTracker";
import type { Post } from "@/types/postTypes";
import { getErrorMessage } from "@/utils/getErrorMessage";
import NetInfo from "@react-native-community/netinfo";
import { FlashList } from "@shopify/flash-list";
import { useFocusEffect } from "expo-router";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Dimensions,
  Platform,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export interface FeedRefreshResult {
  failed: boolean;
  error?: unknown;
}

interface FeedListProps {
  posts: Post[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  hasNextPage: boolean;
  fetchNextPage: () => unknown;
  onRetry: () => unknown;
  refresh: () => Promise<FeedRefreshResult>;
  onScroll?: (scrollY: number) => void;
  headerExtra?: ReactElement | null;
  emptyText?: string;
  isActive?: boolean;
  topInset?: number;
  bottomInset?: number;
  showUploadProgress?: boolean;
  keepListOnEmpty?: boolean;
}

const DRAW_DISTANCE = Dimensions.get("window").height;
const PRELOAD_AHEAD_VIDEOS = 1;
const PRELOAD_BEHIND_VIDEOS = 1;
const LOAD_MORE_REMAINING = 5;
const ANDROID_HIDDEN_SPINNER_OFFSET = -300;

const VIEWABILITY_CONFIG = {
  itemVisiblePercentThreshold: 60,
  minimumViewTime: 150,
};

interface ViewState {
  base: number | null;
  playing: number | null;
}

const EMPTY_VIEW: ViewState = { base: null, playing: null };

const isVideoPost = (post?: Post | null) => {
  if (!post) return false;
  if (post.postType === "question" || post.postType === "course") return false;
  const content = post.content as any;
  return (
    content?.type === "video" &&
    Array.isArray(content?.media) &&
    content.media.length > 0
  );
};

const keyExtractor = (item: Post) => item._id;

const getItemType = (post: Post) => {
  if (post?.postType === "question") return "question";
  if (post?.postType === "course") return "course";
  return isVideoPost(post) ? "video" : "post";
};

const FeedPostCell = memo(function FeedPostCell({
  post,
  store,
}: {
  post: Post;
  store: FeedVideoStore;
}) {
  const { isVisible, isNear } = useFeedVideoState(store, post._id);
  return (
    <Postcard
      post={post}
      isVideoVisible={isVisible}
      isVideoNearVisible={isNear}
    />
  );
});

export default function FeedList({
  posts,
  isLoading,
  isError,
  error,
  isFetchingNextPage,
  isFetchNextPageError,
  hasNextPage,
  fetchNextPage,
  onRetry,
  refresh,
  onScroll,
  headerExtra,
  emptyText,
  isActive = true,
  topInset = 0,
  bottomInset = 10,
  showUploadProgress = true,
  keepListOnEmpty = false,
}: FeedListProps) {
  const { t } = useTranslation();
  const [store] = useState(createFeedVideoStore);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const isLive = isActive && focused;
  const isLiveRef = useRef(isLive);
  isLiveRef.current = isLive;

  const isRefreshingRef = useRef(false);
  const viewRef = useRef<ViewState>(EMPTY_VIEW);
  const postsRef = useRef(posts);
  postsRef.current = posts;

  const videoIndices = useMemo(() => {
    const list: number[] = [];
    posts.forEach((post, i) => {
      if (isVideoPost(post)) list.push(i);
    });
    return list;
  }, [posts]);
  const videoIndicesRef = useRef(videoIndices);
  videoIndicesRef.current = videoIndices;

  const { onViewableItemsChanged: trackViews, clearAllTimers } =
    usePostViewTracker();

  // কোন ভিডিও চলবে আর কোনগুলো আগে থেকে লোড থাকবে
  const syncVideos = useCallback(() => {
    const list = postsRef.current;
    const { base, playing } = viewRef.current;
    const playingId = playing !== null ? (list[playing]?._id ?? null) : null;
    const near = new Set<string>();

    if (!isLiveRef.current) {
      if (playingId) near.add(playingId);
      store.set(null, near);
      return;
    }

    const center = playing ?? base;
    if (center !== null) {
      const videos = videoIndicesRef.current;
      let pos = videos.findIndex((i) => i >= center);
      if (pos === -1) pos = videos.length;

      for (
        let p = pos - PRELOAD_BEHIND_VIDEOS;
        p <= pos + PRELOAD_AHEAD_VIDEOS;
        p++
      ) {
        const post = list[videos[p]];
        if (post) near.add(post._id);
      }
    }
    store.set(playingId, near);
  }, [store]);

  const applyView = useCallback(
    (next: ViewState) => {
      viewRef.current = next;
      syncVideos();
    },
    [syncVideos],
  );

  useEffect(() => {
    if (!isLive) clearAllTimers();
    syncVideos();
  }, [isLive, posts, syncVideos, clearAllTimers]);

  const firstPostId = posts[0]?._id;

  useEffect(() => {
    if (!isActive || isLoading || isRefreshing || !firstPostId) return;
    if (viewRef.current.base !== null) return;

    const first = postsRef.current[0];
    applyView({ base: 0, playing: isVideoPost(first) ? 0 : null });
  }, [isActive, isLoading, isRefreshing, firstPostId, applyView]);

  const handleRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setIsRefreshing(true);

    try {
      const net = await NetInfo.fetch();
      if (net.isConnected === false || net.isInternetReachable === false) {
        return;
      }

      clearAllTimers();
      applyView(EMPTY_VIEW);

      const result = await refresh();

      if (result.failed) {
        Alert.alert(t("feedData.refreshFailed"), getErrorMessage(result.error));
      }
    } finally {
      isRefreshingRef.current = false;
      setIsRefreshing(false);
    }
  }, [applyView, clearAllTimers, refresh, t]);

  const loadMoreIfNeeded = useCallback(() => {
    if (isFetchNextPageError) return;
    if (!hasNextPage || isFetchingNextPage || isRefreshingRef.current) return;
    fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage]);

  // সর্বশেষ logic ref-এ থাকে, তাই FlashList-কে দেওয়া function কখনো বদলায় না
  const viewableRef = useRef<(info: any) => void>(() => {});
  viewableRef.current = (info: any) => {
    if (!isLiveRef.current) return;

    const list = postsRef.current;
    const viewable = (info.viewableItems ?? [])
      .filter((v: any) => v.isViewable && typeof v.index === "number")
      .sort((a: any, b: any) => a.index - b.index);

    if (viewable.length > 0) {
      const first: number = viewable[0].index;
      const token = viewable.find((v: any) => isVideoPost(list[v.index]));
      const playing: number | null = token ? token.index : null;

      applyView({ base: playing ?? first, playing });

      if (list.length - first <= LOAD_MORE_REMAINING) loadMoreIfNeeded();
    } else {
      applyView({ base: viewRef.current.base, playing: null });
    }

    trackViews(info);
  };

  const handleViewableItemsChanged = useCallback((info: any) => {
    viewableRef.current(info);
  }, []);

  const onScrollRef = useRef(onScroll);
  onScrollRef.current = onScroll;

  const handleScroll = useCallback((e: any) => {
    onScrollRef.current?.(Math.max(0, e.nativeEvent.contentOffset.y));
  }, []);

  const renderItem = useCallback(
    ({ item: post }: { item: Post }) => {
      if (!post) return null;
      if (post.postType === "question") return <QuestionCard post={post} />;
      if (post.postType === "course") return <CourseCardFeed post={post} />;
      return <FeedPostCell post={post} store={store} />;
    },
    [store],
  );

  const renderFooter = useCallback(() => {
    if (isRefreshing) return null;
    if (isFetchingNextPage) return <PostCardSkeleton />;

    if (isFetchNextPageError) {
      return (
        <View className="py-6 px-8 items-center gap-3">
          <Text className="text-text-secondary dark:text-dark-text-secondary text-sm text-center">
            {t("feedData.loadMoreFailed")}
          </Text>
          <TouchableOpacity
            onPress={() => fetchNextPage()}
            activeOpacity={0.8}
            className="px-5 py-2.5 rounded-full border border-border dark:border-dark-border"
          >
            <Text className="text-sm font-semibold text-text dark:text-dark-text">
              {t("common.retry")}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (!hasNextPage && posts.length > 0) {
      return (
        <View className="py-6 items-center">
          <Text className="text-gray-500 dark:text-dark-text text-sm">
            {t("feedData.noMorePosts")}
          </Text>
        </View>
      );
    }

    return null;
  }, [
    isRefreshing,
    isFetchingNextPage,
    isFetchNextPageError,
    hasNextPage,
    posts.length,
    fetchNextPage,
    t,
  ]);

  const renderEmpty = useCallback(() => {
    if (isLoading) return <PostCardSkeleton />;

    if (isError) {
      return (
        <View className="py-10 px-8 items-center gap-3">
          <Text className="text-text-secondary dark:text-dark-text-secondary text-sm text-center">
            {getErrorMessage(error)}
          </Text>
          <TouchableOpacity
            onPress={() => onRetry()}
            activeOpacity={0.8}
            className="px-5 py-2.5 rounded-full border border-border dark:border-dark-border"
          >
            <Text className="text-sm font-semibold text-text dark:text-dark-text">
              {t("common.retry")}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <View className="py-10 items-center">
        <Text className="text-gray-500 dark:text-dark-text text-sm text-center px-6">
          {emptyText ?? t("feedData.emptyFeed")}
        </Text>
      </View>
    );
  }, [isLoading, isError, error, onRetry, emptyText, t]);

  if (isLoading && !keepListOnEmpty) {
    return (
      <View
        className="flex-1 bg-background-secondary dark:bg-dark-background-secondary"
        style={{ paddingTop: topInset }}
      >
        <PostCardSkeleton />
        <PostCardSkeleton />
      </View>
    );
  }

  if (isError && posts.length === 0 && !keepListOnEmpty) {
    return (
      <View
        className="flex-1 bg-background-secondary dark:bg-dark-background-secondary"
        style={{ paddingTop: topInset }}
      >
        <ErrorState message={getErrorMessage(error)} onRetry={onRetry} />
      </View>
    );
  }

  const refreshLoader = isRefreshing ? (
    Platform.OS === "ios" ? (
      <View style={{ height: 0 }} pointerEvents="none">
        <View style={{ position: "absolute", top: -64, left: 0, right: 0 }}>
          <PullRefreshLoader />
        </View>
      </View>
    ) : (
      <PullRefreshLoader />
    )
  ) : null;

  return (
    <FlashList
      data={posts}
      keyExtractor={keyExtractor}
      getItemType={getItemType}
      renderItem={renderItem}
      drawDistance={DRAW_DISTANCE}
      onScroll={handleScroll}
      scrollEventThrottle={16}
      viewabilityConfig={VIEWABILITY_CONFIG}
      onViewableItemsChanged={handleViewableItemsChanged}
      ListHeaderComponent={
        <View>
          {refreshLoader}
          {isActive && showUploadProgress && <UploadProgressBar />}
          {headerExtra}
        </View>
      }
      ListFooterComponent={renderFooter}
      ListEmptyComponent={renderEmpty}
      onEndReached={loadMoreIfNeeded}
      onEndReachedThreshold={1}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingTop: topInset,
        paddingBottom: bottomInset,
      }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          colors={["transparent"]}
          progressBackgroundColor="transparent"
          tintColor="transparent"
          progressViewOffset={
            Platform.OS === "android" ? ANDROID_HIDDEN_SPINNER_OFFSET : topInset
          }
        />
      }
    />
  );
}
