import type { RateLimitRule } from "./rateLimit";

const MINUTE = 60_000;

/** Failed credential sign-ins per normalized email. */
export const SIGN_IN_EMAIL_RULE: RateLimitRule = { limit: 5, windowMs: 15 * MINUTE };
/** Failed credential sign-ins per client IP. */
export const SIGN_IN_IP_RULE: RateLimitRule = { limit: 20, windowMs: 15 * MINUTE };
/** Sign-up attempts per client IP. */
export const REGISTER_IP_RULE: RateLimitRule = { limit: 5, windowMs: 60 * MINUTE };
/** Invite lookups and acceptances per signed-in user: the codes are unguessable, this also caps blind tries. */
export const INVITE_ACCEPT_USER_RULE: RateLimitRule = { limit: 10, windowMs: 15 * MINUTE };
