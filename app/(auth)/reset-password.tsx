import { LockIcon } from "@/assets/icon";
import AuthButton from "@/components/ui/auth/AuthButton";
import AuthContainer from "@/components/ui/auth/AuthContainer";
import AuthErrorBox from "@/components/ui/auth/AuthErrorBox";
import AuthHeader from "@/components/ui/auth/AuthHeader";
import AuthInput from "@/components/ui/auth/AuthInput";
import OtpInput from "@/components/ui/auth/OtpInput";
import { useCountdown } from "@/hooks/useCountdown";
import {
  useForgotPasswordMutation,
  useResetPasswordMutation,
} from "@/redux/api/authApi";
import { otpErrorMessage, parseAuthError } from "@/utils/authErrors";
import { isPasswordValid } from "@/utils/passwordRules";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Text, TouchableOpacity, View } from "react-native";

const CODE_LENGTH = 6;

export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { email, resendAfter } = useLocalSearchParams<{
    email?: string;
    resendAfter?: string;
  }>();

  const [resetPassword, { isLoading }] = useResetPasswordMutation();
  const [forgotPassword, { isLoading: isResending }] =
    useForgotPasswordMutation();

  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    code?: string;
    password?: string;
  }>({});
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const { seconds, start } = useCountdown(Number(resendAfter) || 60);

  useEffect(() => {
    if (!email) router.replace("/(auth)/login");
  }, [email]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/login");
  };

  const handlePaste = async () => {
    const text = await Clipboard.getStringAsync();
    const match = text.match(/\d{6}/);
    if (match) {
      setCode(match[0]);
      setFieldErrors((p) => ({ ...p, code: undefined }));
    }
  };

  const handleSubmit = async () => {
    setError(null);
    setInfo(null);
    if (!email) return;

    const errors: { code?: string; password?: string } = {};
    if (code.length !== CODE_LENGTH)
      errors.code = t("authData.validation.codeRequired");
    if (!isPasswordValid(password))
      errors.password = t("authData.validation.passwordWeak");
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await resetPassword({ email, code, newPassword: password }).unwrap();
      Alert.alert(
        t("authData.reset.successTitle"),
        t("authData.reset.successMessage"),
        [
          {
            text: t("authData.reset.ok"),
            // forgot-password ও reset-password স্ক্রিন বন্ধ করে login-এ ফেরা
            onPress: () => router.dismissTo("/(auth)/login"),
          },
        ],
        { cancelable: false },
      );
    } catch (err) {
      setError(otpErrorMessage(err, t));
      const e = parseAuthError(err);
      if (e.code === "OTP_INCORRECT" || e.code === "OTP_INVALID") setCode("");
    }
  };

  const handleResend = async () => {
    if (seconds > 0 || isResending || !email) return;
    setError(null);
    setInfo(null);

    try {
      const res = await forgotPassword({ email }).unwrap();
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
        title={t("authData.reset.title")}
        subtitle={t("authData.reset.subtitle", { email })}
      />

      {error ? <AuthErrorBox message={error} /> : null}

      {info ? (
        <Text className="text-accent text-sm text-center mb-4">{info}</Text>
      ) : null}

      <OtpInput
        value={code}
        onChange={(v) => {
          setCode(v);
          if (fieldErrors.code)
            setFieldErrors((p) => ({ ...p, code: undefined }));
          if (error) setError(null);
        }}
        hasError={!!fieldErrors.code}
        autoFocus
        editable={!isLoading}
        accessibilityLabel={t("authData.reset.title")}
      />

      {fieldErrors.code ? (
        <Text className="text-red-400 text-xs mt-1.5 ml-1">
          {fieldErrors.code}
        </Text>
      ) : null}

      <TouchableOpacity
        onPress={handlePaste}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        className="self-center mt-4 mb-5"
      >
        <Text className="text-accent text-sm font-medium">
          {t("authData.verify.paste")}
        </Text>
      </TouchableOpacity>

      <AuthInput
        label={t("authData.reset.passwordLabel")}
        icon={LockIcon}
        isPassword
        value={password}
        onChangeText={(val) => {
          setPassword(val);
          if (fieldErrors.password)
            setFieldErrors((p) => ({ ...p, password: undefined }));
        }}
        placeholder={t("authData.reset.passwordPlaceholder")}
        autoCapitalize="none"
        error={fieldErrors.password}
      />

      <View className="mt-2">
        <AuthButton
          label={t("authData.reset.submit")}
          loadingLabel={t("authData.reset.submitting")}
          loading={isLoading}
          onPress={handleSubmit}
        />
      </View>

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

        <TouchableOpacity
          onPress={goBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          className="mt-6"
        >
          <Text className="text-text-secondary dark:text-dark-text-secondary text-sm font-medium">
            {t("authData.forgot.back")}
          </Text>
        </TouchableOpacity>
      </View>
    </AuthContainer>
  );
}
