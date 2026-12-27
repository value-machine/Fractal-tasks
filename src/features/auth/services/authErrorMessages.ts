import type { AuthError } from "@/shared/services/supabaseService";
import { getErrorMessage } from "@/shared/utils/errorUtils";
import { GENERIC_AUTH_ERROR_MESSAGE } from "@/features/auth/types/authMessages";

interface AuthErrorRule {
  /** Supabase `error.code`, when the error kind has one. */
  code?: string;
  /** Lowercase fragments matched against the error message. */
  fragments: string[];
  userMessage: string;
}

/** First match wins; order is the precedence. */
const AUTH_ERROR_RULES: AuthErrorRule[] = [
  // Supabase's built-in mailer only delivers to the project's team addresses until custom SMTP is set up.
  {
    code: "email_address_not_authorized",
    fragments: ["email address not authorized"],
    userMessage:
      "Sign-in emails can't be sent to this address yet. Continue with GitHub or Google.",
  },
  {
    code: "over_email_send_rate_limit",
    fragments: ["email rate limit", "over_email_send_rate_limit"],
    userMessage:
      "Too many sign-in emails were sent. Please wait up to an hour, or continue with GitHub or Google.",
  },
  {
    code: "over_request_rate_limit",
    fragments: ["rate limit", "too many requests", "over_request_rate_limit"],
    userMessage: "Too many attempts. Please wait a few minutes and try again.",
  },
  {
    fragments: ["failed to fetch", "network", "networkerror", "connection", "timeout"],
    userMessage: "Network error. Please check your connection and try again.",
  },
];

const containsAny = (message: string, fragments: string[]): boolean =>
  fragments.some((fragment) => message.includes(fragment));

const getErrorCode = (error: unknown): string | undefined => {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as AuthError).code;
    return typeof code === "string" ? code.toLowerCase() : undefined;
  }
  return undefined;
};

/**
 * Maps Supabase and client auth errors to safe English user-facing strings.
 */
export const mapAuthError = (error: unknown): string => {
  const originalMessage = getErrorMessage(error);
  const message = originalMessage.toLowerCase();
  const code = getErrorCode(error);

  const rule = AUTH_ERROR_RULES.find(
    (candidate) =>
      (candidate.code !== undefined && candidate.code === code) ||
      containsAny(message, candidate.fragments)
  );
  if (rule) {
    return rule.userMessage;
  }

  if (message.includes("supabase") && message.includes("configured")) {
    return "Authentication requires Supabase to be configured.";
  }

  return originalMessage || GENERIC_AUTH_ERROR_MESSAGE;
};
