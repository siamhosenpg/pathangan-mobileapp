import { ReplyIcon } from "@/assets/icon";
import { useBottomSheet } from "@/components/ui/bottom-sheet/BottomSheetProvider";
import { useGetRepliesByCommentQuery } from "@/redux/api/commentsApi";
import { useAppSelector } from "@/redux/hooks";
import type { Comment } from "@/types/commentsTypes";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Image,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import GreenMark from "../badges/GreenMark";
import TimeAgo from "../datetime/TimeAgo";
import TextFont from "../font/TextFont";
import CommentMenuSheet from "./CommentMenuSheet";

const REPLIES_PAGE_SIZE = 5;
const REPLY_INDENT = 66; // root avatar (48) + gap + padding
const DELETED_USER_NAME = "Deleted user";

export interface ExpandRequest {
  rootId: string;
  nonce: number;
}

// ===================== একটা comment / reply =====================
interface ItemProps {
  comment: Comment;
  isReply?: boolean;
  parentAuthorId?: string;
  onReply?: (comment: Comment) => void;
  onEdit?: (comment: Comment) => void;
}

const CommentItem = ({
  comment,
  isReply = false,
  parentAuthorId,
  onReply,
  onEdit,
}: ItemProps) => {
  const router = useRouter();
  const { t } = useTranslation();
  const { open } = useBottomSheet();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const secondaryIconColor = isDark ? "#9CA3AF" : "#6B7280";
  const currentUser = useAppSelector((state) => state.auth.user);

  const currentUserId = currentUser?.id || (currentUser as any)?._id;

  // user delete হয়ে গেলে populate এ null আসে
  const user = comment.commentUserId as any | null;
  const isDeletedUser = !user;

  const userName: string = user?.name || DELETED_USER_NAME;
  const userUsername: string | undefined = user?.username;
  const userProfileImage: string | undefined = user?.profileImage;
  const userVerified: boolean = user?.greenmarkVerified || false;

  const isOwn = !!currentUserId && !!user && currentUserId === user._id;
  const initials = isDeletedUser
    ? "?"
    : (user?.name?.charAt(0).toUpperCase() ?? "?");

  // @mention শুধু reply তে দেখাবে। root comment এ কখনোই না।
  // root এর লেখক ছাড়া অন্য কাউকে reply করলে তবেই @mention দেখাবে
  const replyTo = comment.replyToUserId as any | null | undefined;
  const mentionName: string | null = (() => {
    // root (সাধারণ) comment এ mention থাকবে না
    if (!isReply) return null;
    // replyToUserId field ই নেই, মানে কাউকে reply না
    if (replyTo === undefined) return null;
    // field আছে কিন্তু null, মানে যাকে reply করা হয়েছিল সে delete হয়ে গেছে
    if (replyTo === null) return DELETED_USER_NAME;
    if (replyTo._id === parentAuthorId) return null;
    return replyTo.name || DELETED_USER_NAME;
  })();

  // menu আলাদা sheet হিসেবে comment sheet এর উপরে খুলবে
  const openMenu = () => {
    open(
      <CommentMenuSheet
        comment={comment}
        isOwn={isOwn}
        isDeletedUser={isDeletedUser}
        onEdit={isOwn ? onEdit : undefined}
      />,
    );
  };

  const goToProfile = () => {
    if (isDeletedUser || !userUsername) return;
    router.push(`/${userUsername}` as any);
  };

  return (
    <View className={`flex-row gap-2.5 py-2 ${isReply ? "" : "px-2"}`}>
      {/* Avatar */}
      <TouchableOpacity
        onPress={goToProfile}
        disabled={isDeletedUser}
        activeOpacity={0.8}
        className={`${
          isReply ? "w-8 h-8" : "w-12 h-12"
        } rounded-full overflow-hidden bg-accent/10 border border-border dark:border-dark-border flex-shrink-0 mt-0.5`}
      >
        {userProfileImage ? (
          <Image
            source={{ uri: userProfileImage }}
            className="w-full h-full"
            resizeMode="cover"
          />
        ) : (
          <View className="flex-1 items-center justify-center bg-accent/15">
            <Text className="text-accent font-bold text-sm">{initials}</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Content */}
      <View className="flex-1">
        {/* নাম + ৩ ডট */}
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center gap-1 pr-2">
            <TextFont
              className={`text-sm font-semibold flex-shrink ${
                isDeletedUser
                  ? "text-text-tertiary dark:text-dark-text-tertiary"
                  : "text-text dark:text-dark-text"
              }`}
              numberOfLines={1}
            >
              {userName}
            </TextFont>
            {!isDeletedUser && <GreenMark mark={userVerified} size={14} />}
          </View>

          <TouchableOpacity
            onPress={openMenu}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
          >
            <Ionicons
              name="ellipsis-horizontal"
              size={18}
              color={secondaryIconColor}
            />
          </TouchableOpacity>
        </View>

        {/* Text */}
        <TextFont className="text-base font-medium text-text dark:text-dark-text pb-1 leading-6">
          {mentionName && (
            <TextFont className="text-accent font-semibold">
              {`@${mentionName} `}
            </TextFont>
          )}
          {comment.text}
        </TextFont>

        {/* Meta row */}
        <View className="flex-row items-center gap-4">
          <TimeAgo
            date={comment.createdAt}
            className="text-[11px] font-medium text-text-tertiary dark:text-dark-text-tertiary"
          />

          {comment.isEdited && (
            <Text className="text-[11px] font-medium text-text-tertiary dark:text-dark-text-tertiary">
              {t("commentData.edited")}
            </Text>
          )}

          {onReply && (
            <TouchableOpacity
              onPress={() => onReply(comment)}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              className="flex-row items-center gap-1"
            >
              <ReplyIcon
                width={12}
                height={12}
                color={secondaryIconColor}
                fill={secondaryIconColor}
              />
              <Text className="text-[11px] font-semibold text-text-secondary dark:text-dark-text-secondary">
                {t("commentData.reply")}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

// ===================== replies তালিকা =====================
interface RepliesListProps {
  rootId: string;
  parentAuthorId?: string;
  onReply?: (comment: Comment) => void;
  onEdit?: (comment: Comment) => void;
}

const RepliesList = ({
  rootId,
  parentAuthorId,
  onReply,
  onEdit,
}: RepliesListProps) => {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);

  const { data, isLoading, isFetching, isError, refetch } =
    useGetRepliesByCommentQuery({
      commentId: rootId,
      page,
      limit: REPLIES_PAGE_SIZE,
    });

  const replies = data?.data ?? [];

  return (
    <View>
      {isLoading && (
        <View className="py-3 items-start">
          <ActivityIndicator size="small" color="#00914d" />
        </View>
      )}

      {replies.map((reply) => (
        <CommentItem
          key={reply._id}
          comment={reply}
          isReply
          parentAuthorId={parentAuthorId}
          onReply={onReply}
          onEdit={onEdit}
        />
      ))}

      {/* error */}
      {isError && (
        <TouchableOpacity
          onPress={() => refetch()}
          className="py-2 flex-row items-center gap-2"
        >
          <Ionicons name="refresh" size={14} color="#00914d" />
          <Text className="text-xs font-semibold text-accent">
            {t("commentData.repliesLoadFailed")} · {t("commentData.retry")}
          </Text>
        </TouchableOpacity>
      )}

      {/* আরও reply */}
      {!isError && !isLoading && data?.hasMore && (
        <TouchableOpacity
          onPress={() => setPage((p) => p + 1)}
          disabled={isFetching}
          className="py-2 flex-row items-center gap-2"
        >
          {isFetching ? (
            <ActivityIndicator size="small" color="#00914d" />
          ) : (
            <Text className="text-xs font-semibold text-accent">
              {t("commentData.loadMoreReplies")}
            </Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

// ===================== root comment + thread =====================
interface Props {
  comment: Comment;
  onReply?: (comment: Comment) => void;
  onEdit?: (comment: Comment) => void;
  expandRequest?: ExpandRequest | null;
}

const CommentCard = ({ comment, onReply, onEdit, expandRequest }: Props) => {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const repliesCount = comment.repliesCount ?? 0;

  // reply দেওয়ার পর thread নিজে থেকে খুলে যাবে
  useEffect(() => {
    if (expandRequest && expandRequest.rootId === comment._id) {
      setExpanded(true);
    }
  }, [expandRequest, comment._id]);

  return (
    <View className="border-b border-border/20 dark:border-dark-border/20">
      <CommentItem comment={comment} onReply={onReply} onEdit={onEdit} />

      {repliesCount > 0 && (
        <View style={{ paddingLeft: REPLY_INDENT }}>
          <TouchableOpacity
            onPress={() => setExpanded((v) => !v)}
            activeOpacity={0.7}
            className="flex-row items-center gap-2 py-1.5"
          >
            <View className="w-6 h-px bg-border dark:bg-dark-border" />
            <Text className="text-xs font-semibold text-text-secondary dark:text-dark-text-secondary">
              {expanded
                ? t("commentData.hideReplies")
                : t("commentData.viewReplies", { count: repliesCount })}
            </Text>
          </TouchableOpacity>

          {expanded && (
            <RepliesList
              rootId={comment._id}
              parentAuthorId={(comment.commentUserId as any)?._id}
              onReply={onReply}
              onEdit={onEdit}
            />
          )}
        </View>
      )}
    </View>
  );
};

export default CommentCard;
