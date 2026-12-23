import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";

export default function AuthContainer({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <KeyboardAvoidingView
      className="flex-1 bg-background dark:bg-dark-background"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
      >
        <View className="flex-1 px-6 py-10 justify-center">
          <View className="w-full max-w-md self-center">{children}</View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
