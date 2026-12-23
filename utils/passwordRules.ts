export const isPasswordValid = (pw: string) =>
  pw.length >= 8 && pw.length <= 72 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
