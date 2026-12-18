import { defineAuth } from "@aws-amplify/backend";

/**
 * FinBud sign-in: email + password, email verification on sign-up,
 * "forgot password" via emailed code, and optional TOTP two-factor auth
 * (works with Microsoft Authenticator, Google Authenticator, 1Password, Authy...).
 * Users turn 2FA on from Settings > Security.
 */
export const auth = defineAuth({
  loginWith: {
    email: {
      verificationEmailStyle: "CODE",
      verificationEmailSubject: "Your FinBud verification code",
      verificationEmailBody: (createCode) =>
        `Welcome to FinBud! Your verification code is ${createCode()}`,
    },
  },
  multifactor: {
    mode: "OPTIONAL",
    totp: true,
  },
  accountRecovery: "EMAIL_ONLY",
  userAttributes: {
    givenName: { required: false, mutable: true },
  },
});
