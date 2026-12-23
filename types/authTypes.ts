export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  username?: string;
  termsAccepted: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  profileImage?: string;
  email: string;
  badges?: string[];
  greenmarkVerified?: boolean;
  termsUpToDate?: boolean;
  emailVerified?: boolean;
}

// login ও verify-email সফল হলে
export interface AuthResponse {
  token: string;
  user: AuthUser;
  message: string;
}

// register সফল হলে token আসে না, শুধু কোড পাঠানো হয়
export interface RegisterResponse {
  message: string;
  requiresVerification: boolean;
  email: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface VerifyEmailRequest {
  email: string;
  code: string;
}

export interface EmailRequest {
  email: string;
}

export interface OtpSentResponse {
  message: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface ResetPasswordRequest {
  email: string;
  code: string;
  newPassword: string;
}

export interface MessageResponse {
  message: string;
}

export interface GetMeResponse {
  user: AuthUser;
}

export interface LogoutResponse {
  message: string;
}

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isReady: boolean;
}
