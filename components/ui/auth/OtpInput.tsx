import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

const ACCENT = "#22c55e";
const ERROR = "#f87171";

type Props = {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  hasError?: boolean;
  autoFocus?: boolean;
  editable?: boolean;
  accessibilityLabel?: string;
};

export default function OtpInput({
  value,
  onChange,
  length = 6,
  hasError,
  autoFocus,
  editable = true,
  accessibilityLabel,
}: Props) {
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <View style={{ height: 56 }}>
      <View className="flex-row gap-2 flex-1" pointerEvents="none">
        {Array.from({ length }).map((_, i) => {
          const isActive = focused && i === activeIndex;
          return (
            <View
              key={i}
              className="flex-1 items-center justify-center rounded-2xl bg-background-secondary dark:bg-dark-background-secondary border-border dark:border-dark-border"
              style={[
                { borderWidth: 1.5 },
                hasError
                  ? { borderColor: ERROR }
                  : isActive
                    ? { borderColor: ACCENT }
                    : null,
              ]}
            >
              <Text className="text-xl font-bold text-text dark:text-dark-text">
                {value[i] ?? ""}
              </Text>
            </View>
          );
        })}
      </View>

      {/* পুরো জায়গা জুড়ে থাকা লুকানো input: ট্যাপ করলে কীবোর্ড খোলে, পেস্টও কাজ করে */}
      <TextInput
        value={value}
        onChangeText={(txt) =>
          onChange(txt.replace(/\D/g, "").slice(0, length))
        }
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        autoFocus={autoFocus}
        editable={editable}
        caretHidden
        accessibilityLabel={accessibilityLabel}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[StyleSheet.absoluteFill, { opacity: 0 }]}
      />
    </View>
  );
}
