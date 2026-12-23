import { MailIcon } from "@/assets/icon";
import AuthButton from "@/components/ui/auth/AuthButton";
import AuthContainer from "@/components/ui/auth/AuthContainer";
import AuthErrorBox from "@/components/ui/auth/AuthErrorBox";
import AuthHeader from "@/components/ui/auth/AuthHeader";
import AuthInput from "@/components/ui/auth/AuthInput";
import { useForgotPasswordMutation } from "@/redux/api/authApi";
import { isNetworkError, parseAuthError } from "@/utils/authErrors";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text, TouchableOpacity, View } from "react-native";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();

  const [email, setEmail] = useState(emailParam ?? "");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [serverError, setServerError] = useState<string | null>(null);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/login");
  };

  const handleSubmit = async () => {
    setServerError(null);

    const value = email.trim();
    if (!value) {
      setFieldError(t("authData.validation.emailRequired"));
      return;
    }
    if (!EMAIL_REGEX.test(value)) {
      setFieldError(t("authData.validation.emailInvalid"));
      return;
    }

    try {
      const res = await forgotPassword({ email: value }).unwrap();
      router.push({
        pathname: "/(auth)/reset-password",
        params: {
          email: value,
          resendAfter: String(res.resendAfterSeconds ?? 60),
        },
      });
    } catch (err) {
      const e = parseAuthError(err);
      if (isNetworkError(e.status))
        setServerError(t("authData.errors.network"));
      else if (e.status === 429)
        setServerError(t("authData.errors.tooManyRequests"));
      else setServerError(t("authData.errors.generic"));
    }
  };

  return (
    <AuthContainer>
      <AuthHeader
        title={t("authData.forgot.title")}
        subtitle={t("authData.forgot.subtitle")}
      />

      {serverError ? <AuthErrorBox message={serverError} /> : null}

      <AuthInput
        label={t("authData.forgot.emailLabel")}
        icon={MailIcon}
        value={email}
        onChangeText={(val) => {
          setEmail(val);
          if (fieldError) setFieldError(undefined);
        }}
        placeholder={t("authData.forgot.emailPlaceholder")}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        error={fieldError}
      />

      <View className="mt-2">
        <AuthButton
          label={t("authData.forgot.submit")}
          loadingLabel={t("authData.forgot.submitting")}
          loading={isLoading}
          showArrow
          onPress={handleSubmit}
        />
      </View>

      <TouchableOpacity
        onPress={goBack}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        className="self-center mt-6"
      >
        <Text className="text-text-secondary dark:text-dark-text-secondary text-sm font-medium">
          {t("authData.forgot.back")}
        </Text>
      </TouchableOpacity>
    </AuthContainer>
  );
}
