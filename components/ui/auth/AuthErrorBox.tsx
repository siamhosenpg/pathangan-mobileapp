import { AlertCircleIcon } from "@/assets/icon";
import { Text, View } from "react-native";

export default function AuthErrorBox({ message }: { message: string }) {
  return (
    <View className="bg-red-500/10 border border-red-500/20 px-4 py-3 rounded-2xl mb-5 flex-row items-center gap-2">
      <AlertCircleIcon width={18} height={18} color="#f87171" />
      <Text className="text-red-400 text-sm flex-1">{message}</Text>
    </View>
  );
}
