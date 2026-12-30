import { useGetAnswersByQuestionQuery } from "@/redux/api/answer/answersApi";
import type { Answer } from "@/types/answerTypes";
import type { Post } from "@/types/postTypes";
import { useRecyclingState } from "@shopify/flash-list";
import { memo } from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { useBottomSheet } from "../../bottom-sheet/useBottomSheet";
import AnswerButton from "../../buttons/AnswerButton";
import BookmarkButton from "../../buttons/BookmarkButton";
import LikeButton from "../../buttons/LikeButton";
import ShareButton from "../../buttons/ShareButton";
import TextFont from "../../font/TextFont";
import ModerationNotice from "../postcard/ModerationNotice";
import PostCountLeft from "../postcard/PostCountLeft";
import PostProfileTop from "../postcard/PostProfileTop";
import AnswerCard from "./AnswerCard";
import AnswerPopupContent from "./AnswerPopupContent";

const LOAD_MORE_LIMIT = 8;

const rowClass = (index: number, length: number) =>
  index !== length - 1
    ? "border-b border-border/50 dark:border-dark-border/50"
    : "";

const QuestionCard = ({ post }: { post: Post }) => {
  const { userid, question, createdAt, _id, previewAnswers, answersCount } =
    post;
  const { open } = useBottomSheet();

  const [showMore, setShowMore] = useRecyclingState(false, [_id]);
  const [cursor, setCursor] = useRecyclingState<string | undefined>(undefined, [
    _id,
  ]);
  const [loadedAnswers, setLoadedAnswers] = useRecyclingState<Answer[]>(
    [],
    [_id],
  );

  const { data, isFetching } = useGetAnswersByQuestionQuery(
    { questionId: _id, limit: LOAD_MORE_LIMIT, cursor },
    { skip: !showMore },
  );

  let allLoaded = loadedAnswers;
  if (showMore && data) {
    const existing = new Set([
      ...(previewAnswers ?? []).map((a) => a._id),
      ...loadedAnswers.map((a) => a._id),
    ]);
    allLoaded = [
      ...loadedAnswers,
      ...data.answers.filter((a) => !existing.has(a._id)),
    ];
  }

  const handleLoadMore = () => {
    if (!showMore) {
      setShowMore(true);
      return;
    }
    if (data?.nextCursor) {
      setLoadedAnswers(allLoaded);
      setCursor(data.nextCursor);
    }
  };

  const previewCount = previewAnswers?.length ?? 0;
  const hasMoreToLoad = previewCount + allLoaded.length < (answersCount ?? 0);

  return (
    <View className="bg-background dark:bg-dark-background pt-4 border-b border-border dark:border-dark-border">
      <ModerationNotice notice={post.moderationNotice} />
      <PostProfileTop user={userid} createdAt={createdAt} postId={_id} />

      <TextFont className="mt-2 px-4 text-text dark:text-dark-text font-semibold text-base leading-6">
        {question?.questionText}
      </TextFont>

      {previewAnswers && previewAnswers.length > 0 && (
        <View className="px-4 mt-2 gap-2">
          {previewAnswers.map((answer, i) => (
            <View
              key={answer._id}
              className={rowClass(i, previewAnswers.length)}
            >
              <AnswerCard answer={answer} questionId={_id} />
            </View>
          ))}
        </View>
      )}

      {allLoaded.length > 0 && (
        <View className="px-4 mt-1 gap-2">
          {allLoaded.map((answer, i) => (
            <View key={answer._id} className={rowClass(i, allLoaded.length)}>
              <AnswerCard answer={answer} questionId={_id} />
            </View>
          ))}
        </View>
      )}

      <View className="px-4 py-2 mt-2 w-full border-b border-border/50 dark:border-dark-border/50 flex-row items-center justify-between">
        <PostCountLeft
          likesCount={post.likesCount}
          commentsCount={post.commentsCount}
          sharesCount={post.sharesCount}
          viewsCount={post.viewsCount}
          classStyle="w-fit"
        />

        {isFetching && <ActivityIndicator size="small" color="#00914d" />}

        {!isFetching && hasMoreToLoad && (
          <TouchableOpacity onPress={handleLoadMore}>
            <Text className="text-sm w-fit shrink-0 font-semibold text-accent-secondary dark:text-dark-accent-secondary">
              আরো উত্তর দেখুন
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View className="px-4 flex-row items-center justify-between">
        <View className="flex-row items-center gap-6">
          <LikeButton postId={_id} initialLiked={post.isReacted} />
          <AnswerButton
            onClick={() =>
              open(
                <AnswerPopupContent
                  questionId={_id}
                  questionText={question?.questionText ?? ""}
                />,
              )
            }
          />
          <ShareButton postId={_id} title={question?.questionText} />
        </View>
        <BookmarkButton postId={_id} />
      </View>
    </View>
  );
};

export default memo(QuestionCard);
