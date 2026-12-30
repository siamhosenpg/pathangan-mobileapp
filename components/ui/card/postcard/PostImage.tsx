import { getFitUrl, getOptimizedUrl } from "@/utils/imageUrl";
import { useRecyclingState } from "@shopify/flash-list";
import { Image } from "expo-image";
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Dimensions, FlatList, TouchableOpacity, View } from "react-native";
import ImageFullScreen from "./ImageFullScreen";

interface Props {
  images: string[];
  postId?: string;
}

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const MIN_HEIGHT = SCREEN_WIDTH * 0.5;
const MAX_HEIGHT = 500;
const PADDING = 8;
const ITEM_GAP = 6;
const VISIBLE_COUNT = 1.6;
const ITEM_WIDTH =
  (SCREEN_WIDTH - PADDING * 2 - ITEM_GAP * (VISIBLE_COUNT - 1)) / VISIBLE_COUNT;
const ITEM_HEIGHT = ITEM_WIDTH * (4 / 3);
const ITEM_RATIO = ITEM_WIDTH / ITEM_HEIGHT;
const FULLSCREEN_WIDTH = SCREEN_WIDTH * 1.5;
const FULLSCREEN_MAX_PX = 2048;
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 50 };

const heightCache = new Map<string, number>();

const clampHeight = (w: number, h: number) =>
  Math.min(Math.max(SCREEN_WIDTH * (h / w), MIN_HEIGHT), MAX_HEIGHT);

const Separator = () => <View style={{ width: ITEM_GAP }} />;

const SingleImage = memo(
  ({ uri, recyclingKey }: { uri: string; recyclingKey?: string }) => {
    const [imageHeight, setImageHeight] = useRecyclingState(
      heightCache.get(uri) ?? Math.min(SCREEN_WIDTH, MAX_HEIGHT),
      [uri],
    );
    const [open, setOpen] = useRecyclingState(false, [uri]);
    const [used, setUsed] = useRecyclingState(false, [uri]);
    const [failed, setFailed] = useRecyclingState(false, [uri]);

    const displayUrl = useMemo(
      () => getFitUrl(uri, SCREEN_WIDTH) ?? uri,
      [uri],
    );
    const fullImages = useMemo(
      () => [getFitUrl(uri, FULLSCREEN_WIDTH, FULLSCREEN_MAX_PX) ?? uri],
      [uri],
    );
    const placeholders = useMemo(() => [displayUrl], [displayUrl]);

    return (
      <>
        <TouchableOpacity
          onPress={() => {
            setUsed(true);
            setOpen(true);
          }}
          activeOpacity={0.9}
        >
          <View
            className="border-t border-b border-border/60 dark:border-dark-border/70 bg-background-tertiary dark:bg-dark-background-tertiary"
            style={{ width: SCREEN_WIDTH, height: imageHeight }}
          >
            {!failed && (
              <Image
                source={{ uri: displayUrl }}
                style={{ flex: 1 }}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={recyclingKey ?? uri}
                onLoad={(e) => {
                  const { width, height } = e.source;
                  if (!width || !height) return;
                  const h = clampHeight(width, height);
                  heightCache.set(uri, h);
                  if (h !== imageHeight) setImageHeight(h);
                }}
                onError={() => setFailed(true)}
              />
            )}
          </View>
        </TouchableOpacity>

        {used && (
          <ImageFullScreen
            images={fullImages}
            placeholders={placeholders}
            initialIndex={0}
            visible={open}
            onClose={() => setOpen(false)}
          />
        )}
      </>
    );
  },
);

const SliderItem = memo(
  ({
    uri,
    index,
    onPress,
  }: {
    uri: string;
    index: number;
    onPress: (i: number) => void;
  }) => (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={() => onPress(index)}
      style={{ width: ITEM_WIDTH, height: ITEM_HEIGHT }}
    >
      <View className="flex-1 rounded-xl overflow-hidden border border-border/50 dark:border-dark-border/50 bg-background-tertiary dark:bg-dark-background-tertiary">
        <Image
          source={{ uri }}
          style={{ flex: 1 }}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={uri}
        />
      </View>
    </TouchableOpacity>
  ),
);

const MultiImage = memo(({ images }: { images: string[] }) => {
  const id = images[0];
  const [activeIndex, setActiveIndex] = useRecyclingState(0, [id]);
  const [open, setOpen] = useRecyclingState(false, [id]);
  const [used, setUsed] = useRecyclingState(false, [id]);
  const [openIndex, setOpenIndex] = useRecyclingState(0, [id]);
  const listRef = useRef<FlatList<string>>(null);

  const slideUrls = useMemo(
    () =>
      images.map(
        (u) => getOptimizedUrl(u, ITEM_WIDTH, ITEM_RATIO, "auto") ?? u,
      ),
    [images],
  );
  const fullUrls = useMemo(
    () =>
      images.map((u) => getFitUrl(u, FULLSCREEN_WIDTH, FULLSCREEN_MAX_PX) ?? u),
    [images],
  );

  // cell recycle হলে slider শুরুতে ফিরবে
  useLayoutEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [id]);

  // user সোয়াইপ করলে তবেই সামনের ছবি আগে থেকে নামবে
  useEffect(() => {
    if (activeIndex === 0) return;
    const urls = slideUrls.slice(activeIndex + 1, activeIndex + 3);
    if (urls.length) Image.prefetch(urls, "memory-disk");
  }, [activeIndex, slideUrls]);

  const setIndexRef = useRef(setActiveIndex);
  setIndexRef.current = setActiveIndex;

  const onViewable = useRef(({ viewableItems }: { viewableItems: any[] }) => {
    const idx = viewableItems[0]?.index;
    if (idx != null) setIndexRef.current(idx);
  }).current;

  const handlePress = (index: number) => {
    setOpenIndex(index);
    setUsed(true);
    setOpen(true);
  };

  return (
    <View style={{ height: ITEM_HEIGHT }}>
      <FlatList
        ref={listRef}
        data={slideUrls}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={ITEM_WIDTH + ITEM_GAP}
        snapToAlignment="start"
        decelerationRate="fast"
        initialNumToRender={2}
        windowSize={3}
        maxToRenderPerBatch={2}
        contentContainerStyle={{ paddingHorizontal: PADDING }}
        keyExtractor={(_, i) => i.toString()}
        getItemLayout={(_, index) => ({
          length: ITEM_WIDTH + ITEM_GAP,
          offset: (ITEM_WIDTH + ITEM_GAP) * index,
          index,
        })}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={VIEWABILITY_CONFIG}
        ItemSeparatorComponent={Separator}
        renderItem={({ item, index }) => (
          <SliderItem uri={item} index={index} onPress={handlePress} />
        )}
      />

      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          bottom: 10,
          left: 0,
          right: 0,
          flexDirection: "row",
          justifyContent: "center",
          gap: 5,
        }}
      >
        {images.map((_, i) => (
          <View
            key={i}
            style={{
              width: i === activeIndex ? 18 : 6,
              height: 6,
              borderRadius: 3,
              backgroundColor:
                i === activeIndex ? "#ffffff" : "rgba(255,255,255,0.45)",
            }}
          />
        ))}
      </View>

      {used && (
        <ImageFullScreen
          images={fullUrls}
          placeholders={slideUrls}
          initialIndex={openIndex}
          visible={open}
          onClose={() => setOpen(false)}
        />
      )}
    </View>
  );
});

const PostImage = ({ images, postId }: Props) => {
  if (!images || images.length === 0) return null;

  if (images.length === 1) {
    return (
      <SingleImage
        uri={images[0]}
        recyclingKey={postId ? `${postId}-0` : undefined}
      />
    );
  }

  return <MultiImage images={images} />;
};

export default memo(PostImage);
