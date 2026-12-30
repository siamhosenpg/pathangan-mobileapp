import { useBottomSheet } from "@/components/ui/bottom-sheet/BottomSheetProvider";
import type { Post } from "@/types/postTypes";
import { getAvatarUrl, getFitUrl } from "@/utils/imageUrl";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { Dimensions, Text, TouchableOpacity, View } from "react-native";
import GreenMark from "../../badges/GreenMark";
import CommentsButton from "../../buttons/CommentsButton";
import LikeButton from "../../buttons/LikeButton";
import ShareButton from "../../buttons/ShareButton";
import CommentSheet from "../../comments/CommentSheet";
import TimeAgo from "../../datetime/TimeAgo";
import PostThreeDotMenu from "../../threedotmenu/PostThreeDotMenu";
import PostCountLeft from "../postcard/PostCountLeft";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const CourseCardFeed = ({ post }: { post: Post }) => {
  const { t } = useTranslation();
  const { userid, course, createdAt } = post;
  const router = useRouter();
  const { open } = useBottomSheet();

  const thumbnail = course?.media?.find((m) => m.type === "image")?.url;
  const thumbUrl = getFitUrl(thumbnail, SCREEN_WIDTH);
  const avatarUrl = getAvatarUrl(userid.profileImage, 40);

  return (
    <View className="bg-background dark:bg-dark-background border-b border-border dark:border-dark-border">
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => router.push(`/course/${post._id}`)}
        className="w-full p-2"
      >
        <View className="w-full aspect-square rounded-xl overflow-hidden bg-indigo-500/10 items-center justify-center">
          {thumbUrl ? (
            <Image
              source={{ uri: thumbUrl }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={post._id}
            />
          ) : (
            <Text className="text-text-secondary dark:text-dark-text-secondary text-sm">
              ছবি নেই
            </Text>
          )}
        </View>
      </TouchableOpacity>

      <Text
        className="text-text dark:text-dark-text font-semibold text-base leading-6 px-4 pt-1"
        numberOfLines={2}
      >
        {course?.title}
      </Text>

      <View className="flex-row mt-1.5 justify-between gap-2.5 px-4 w-full">
        <View className="flex-row items-center gap-2">
          <TouchableOpacity
            onPress={() => router.push(`/(tabs)/${userid.username}`)}
            className="w-10 h-10 rounded-full overflow-hidden bg-indigo-500/20 border border-border dark:border-dark-border items-center justify-center"
          >
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={userid._id}
              />
            ) : (
              <Text className="text-accent font-bold">
                {userid.name?.charAt(0).toUpperCase()}
              </Text>
            )}
          </TouchableOpacity>
          <View>
            <View className="flex-row items-center gap-1">
              <Text className="text-text dark:text-dark-text text-sm font-semibold">
                {userid.name}
              </Text>
              <GreenMark mark={userid?.greenmarkVerified || false} size={12} />
            </View>
            <TimeAgo
              date={createdAt}
              className="text-text-tertiary dark:text-dark-text-tertiary text-[10px] font-medium"
            />
          </View>
        </View>

        <View className="flex-row items-center">
          <View className="flex-row items-center gap-0.5 bg-accent/10 px-2 py-1 rounded-full border border-accent/30">
            <Text className="text-accent-secondary dark:text-dark-accent-secondary font-semibold">
              {course?.price === 0 ? "বিনামূল্যে" : `${course?.price}`}
            </Text>
            {course?.price !== 0 && (
              <Text className="text-accent dark:text-dark-accent-secondary font-semibold text-sm">
                {t("taka")}
              </Text>
            )}
          </View>
        </View>
      </View>

      <View className="mt-3">
        <View className="px-4 py-2 border-b border-border/50 dark:border-dark-border/50">
          <PostCountLeft
            likesCount={post.likesCount}
            commentsCount={post.commentsCount}
            sharesCount={post.sharesCount}
            viewsCount={post.viewsCount}
          />
        </View>

        <View className="px-4 flex-row items-center justify-between">
          <View className="flex-row items-center gap-6">
            <LikeButton postId={post._id} initialLiked={post.isReacted} />
            <CommentsButton
              onClick={() => open(<CommentSheet postId={post._id} />)}
            />
            <ShareButton postId={post._id} title={course?.title} />
          </View>
          <TouchableOpacity
            onPress={() =>
              open(
                <PostThreeDotMenu
                  postId={post._id}
                  postAuthorId={userid._id}
                />,
              )
            }
          >
            <Ionicons name="ellipsis-horizontal" size={22} color="#6B7280" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

export default memo(CourseCardFeed);
