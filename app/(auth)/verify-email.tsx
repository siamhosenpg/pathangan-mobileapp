import AuthButton from "@/components/ui/auth/AuthButton";
import AuthContainer from "@/components/ui/auth/AuthContainer";
import AuthErrorBox from "@/components/ui/auth/AuthErrorBox";
import AuthHeader from "@/components/ui/auth/AuthHeader";
import OtpInput from "@/components/ui/auth/OtpInput";
import { useCountdown } from "@/hooks/useCountdown";
import {
  useGetMeQuery,
  useResendVerificationMutation,
  useVerifyEmailMutation,
} from "@/redux/api/authApi";
import { setUser } from "@/redux/features/auth/authSlice";
import { useAppDispatch } from "@/redux/hooks";
import { otpErrorMessage, parseAuthError } from "@/utils/authErrors";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, TouchableOpacity, View } from "react-native";

const CODE_LENGTH = 6;

export default function VerifyEmailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { email, resendAfter } = useLocalSearchParams<{
    email?: string;
    resendAfter?: string;
  }>();

  const { refetch } = useGetMeQuery();
  const [verifyEmail, { isLoading }] = useVerifyEmailMutation();
  const [resendVerification, { isLoading: isResending }] =
    useResendVerificationMutation();

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const { seconds, start } = useCountdown(Number(resendAfter) || 60);

  // ইমেইল ছাড়া এই স্ক্রিনে আসার মানে নেই
  useEffect(() => {
    if (!email) router.replace("/(auth)/login");
  }, [email]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/login");
  };

  const submit = async (value: string) => {
    if (isLoading || !email) return;
    setError(null);
    setInfo(null);

    try {
      const res = await verifyEmail({ email, code: value }).unwrap();
      dispatch(setUser(res.user));
      await refetch();
      router.replace("/(tabs)/feed");
    } catch (err) {
      setError(otpErrorMessage(err, t));
      setCode("");
    }
  };

  const handleChange = (value: string) => {
    setCode(value);
    if (error) setError(null);
    // ৬ অঙ্ক পূর্ণ হলেই নিজে থেকে যাচাই
    if (value.length === CODE_LENGTH) void submit(value);
  };

  const handlePaste = async () => {
    const text = await Clipboard.getStringAsync();
    const match = text.match(/\d{6}/);
    if (match) handleChange(match[0]);
  };

  const handleResend = async () => {
    if (seconds > 0 || isResending || !email) return;
    setError(null);
    setInfo(null);

    try {
      const res = await resendVerification({ email }).unwrap();
      start(res.resendAfterSeconds ?? 60);
      setInfo(t("authData.verify.resent"));
    } catch (err) {
      const e = parseAuthError(err);
      if (e.retryAfter) start(e.retryAfter);
      setError(otpErrorMessage(err, t));
    }
  };

  if (!email) return null;

  return (
    <AuthContainer>
      <AuthHeader
        title={t("authData.verify.title")}
        subtitle={t("authData.verify.subtitle", { email })}
      />

      {error ? <AuthErrorBox message={error} /> : null}

      {info ? (
        <Text className="text-accent text-sm text-center mb-4">{info}</Text>
      ) : null}

      <OtpInput
        value={code}
        onChange={handleChange}
        hasError={!!error}
        autoFocus
        editable={!isLoading}
        accessibilityLabel={t("authData.verify.title")}
      />

      <TouchableOpacity
        onPress={handlePaste}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        className="self-center mt-4 mb-6"
      >
        <Text className="text-accent text-sm font-medium">
          {t("authData.verify.paste")}
        </Text>
      </TouchableOpacity>

      <AuthButton
        label={t("authData.verify.submit")}
        loadingLabel={t("authData.verify.submitting")}
        loading={isLoading}
        disabled={code.length !== CODE_LENGTH}
        onPress={() => submit(code)}
      />

      <View className="items-center mt-6">
        {seconds > 0 ? (
          <Text className="text-text-tertiary dark:text-dark-text-tertiary text-sm">
            {t("authData.verify.resendIn", { seconds })}
          </Text>
        ) : (
          <TouchableOpacity
            onPress={handleResend}
            disabled={isResending}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text className="text-accent font-semibold text-sm">
              {t("authData.verify.resend")}
            </Text>
          </TouchableOpacity>
        )}

        <Text className="text-text-tertiary dark:text-dark-text-tertiary text-xs text-center mt-3">
          {t("authData.verify.spamHint")}
        </Text>

        <TouchableOpacity
          onPress={goBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          className="mt-6"
        >
          <Text className="text-text-secondary dark:text-dark-text-secondary text-sm font-medium">
            {t("authData.verify.backToLogin")}
          </Text>
        </TouchableOpacity>
      </View>
    </AuthContainer>
  );
}
