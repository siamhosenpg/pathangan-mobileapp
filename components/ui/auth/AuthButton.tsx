import { ArrowRightIcon } from "@/assets/icon";
import { ActivityIndicator, Text, TouchableOpacity } from "react-native";

type Props = {
  label: string;
  loadingLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  showArrow?: boolean;
  onPress: () => void;
};

export default function AuthButton({
  label,
  loadingLabel,
  loading,
  disabled,
  showArrow,
  onPress,
}: Props) {
  const inactive = !!loading || !!disabled;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={inactive}
      activeOpacity={0.85}
      className="w-full h-[52px] rounded-2xl bg-accent items-center justify-center flex-row gap-2"
      style={{ opacity: inactive ? 0.45 : 1 }}
    >
      {loading ? (
        <>
          <ActivityIndicator size="small" color="#fff" />
          <Text className="text-white font-semibold text-sm">
            {loadingLabel ?? label}
          </Text>
        </>
      ) : (
        <>
          <Text className="text-white font-semibold text-[15px]">{label}</Text>
          {showArrow ? (
            <ArrowRightIcon width={18} height={18} color="#fff" />
          ) : null}
        </>
      )}
    </TouchableOpacity>
  );
}
