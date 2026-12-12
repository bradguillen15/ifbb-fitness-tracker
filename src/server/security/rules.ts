import type { RateLimitRule } from "./rateLimit";

const MINUTE = 60_000;

/** Failed credential sign-ins per normalized email. */
export const SIGN_IN_EMAIL_RULE: RateLimitRule = { limit: 5, windowMs: 15 * MINUTE };
/** Failed credential sign-ins per client IP. */
export const SIGN_IN_IP_RULE: RateLimitRule = { limit: 20, windowMs: 15 * MINUTE };
/** Sign-up attempts per client IP. */
export const REGISTER_IP_RULE: RateLimitRule = { limit: 5, windowMs: 60 * MINUTE };
/** Team invitations sent per signed-in inviter (leader or sub-leader): inviting by email reveals whether an account exists, so it is capped. */
export const INVITE_SEND_LEADER_RULE: RateLimitRule = { limit: 20, windowMs: 15 * MINUTE };
