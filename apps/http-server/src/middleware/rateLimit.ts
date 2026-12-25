import type { RequestHandler } from "express";
import rateLimit from "express-rate-limit";

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_LIMIT_MESSAGE = "Too many attempts. Please try again in a few minutes.";

const authLimitOptions = {
  windowMs: AUTH_WINDOW_MS,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    // The better-auth client reads the top-level message.
    message: AUTH_LIMIT_MESSAGE,
    error: {
      message: AUTH_LIMIT_MESSAGE,
    },
  },
};

const credentialRateLimit = rateLimit({ ...authLimitOptions, limit: 30 });
const sessionRateLimit = rateLimit({ ...authLimitOptions, limit: 1000 });

// Routine calls that can't be used to guess credentials. Every page load makes a get-session call.
const ROUTINE_AUTH_PATH = /^\/(get-session|sign-out|callback\/[^/]+)\/?$/;

/** Mount at the better-auth base path. Anything not known to be routine gets the strict limit. */
export const authRateLimit: RequestHandler = (req, res, next) => {
  const limiter = ROUTINE_AUTH_PATH.test(req.path) ? sessionRateLimit : credentialRateLimit;
  return limiter(req, res, next);
};

export const livekitTokenRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      message: "Too many LiveKit token requests. Please wait and try again.",
    },
  },
});
