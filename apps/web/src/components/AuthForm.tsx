"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleAlert, Eye, EyeOff } from "lucide-react";
import { signIn, signUp } from "@/lib/auth-client";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  state_mismatch: "Your sign-in session expired or was tampered with. Please try again.",
  state_not_found: "Your sign-in session expired. Please try again.",
  please_restart_the_process: "Something interrupted your sign-in. Please try again.",
  oauth_provider_not_found: "Google sign-in is temporarily unavailable. Please try again later.",
  unable_to_get_user_info: "We couldn't retrieve your Google account details. Please try again.",
};

// ── Google SVG ───────────────────────────────────────────────────
const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615Z" fill="#4285F4"/>
    <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853"/>
    <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="#FBBC05"/>
    <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z" fill="#EA4335"/>
  </svg>
);

// ── Spinner ──────────────────────────────────────────────────────
const Spinner = () => (
  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
  </svg>
);

const LABEL_CLASS = "text-[13px] font-semibold text-[#1A1A2E]";
const INPUT_CLASS =
  "h-12 w-full rounded-2xl border border-[#dbeafe] bg-[#f4f9ff] px-4 text-[16px] text-[#1A1A2E] outline-none transition-[background-color,border-color,box-shadow] duration-200 placeholder:text-[#7d86a3] hover:border-[#b9d8ff] focus:border-[#5A9CF8] focus:bg-white focus:ring-[3px] focus:ring-[#7BB4FF]/30";
const FOCUS_RING =
  "outline-none focus-visible:ring-[3px] focus-visible:ring-[#5A9CF8]/50 focus-visible:ring-offset-2";

type AuthMode = "signin" | "signup";

interface AuthFormProps {
  mode: AuthMode;
}

export default function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [name, setName]       = useState("");
  const [email, setEmail]     = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const isSignup = mode === "signup";

  // ── Surface OAuth errors bounced back from the backend ─────────────
  useEffect(() => {
    const oauthError = searchParams.get("error");
    if (!oauthError) return;
    setError(OAUTH_ERROR_MESSAGES[oauthError] ?? "Google sign-in failed. Please try again.");
    router.replace(mode === "signup" ? "/sign-up" : "/sign-in");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // ── Google OAuth ────────────────────────────────────────────────
  async function handleGoogle() {
    setError("");
    setGoogleLoading(true);
    try {
      const { error: err } = await signIn.social({
        provider: "google",
        callbackURL: `${window.location.origin}/v1/space`,
      });
      if (err) {
        setError("Google sign-in failed. Please try again.");
        setGoogleLoading(false);
      }
    } catch {
      setError("Google sign-in failed. Please try again.");
      setGoogleLoading(false);
    }
  }

  // ── Email / Password ────────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isSignup) {
        const { error: err } = await signUp.email({ name, email, password });
        if (err) { setError(err.message ?? "Sign-up failed."); return; }
        router.push("/v1/space");
      } else {
        const { error: err } = await signIn.email({ email, password });
        if (err) { setError(err.message ?? "Invalid email or password."); return; }
        router.push("/v1/space");
      }
    } catch {
      setError("We couldn't reach ConvoCity. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-[440px]">
      <div className="rounded-[32px] border border-white bg-white/90 px-6 py-8 shadow-[0_20px_60px_rgba(51,92,255,0.12)] backdrop-blur-xl sm:px-10 sm:py-10">
        <h1 className="mb-2 text-[32px] font-bold leading-[1.1] tracking-[-0.04em] text-[#1A1A2E]">
          {isSignup ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mb-7 text-[15px] leading-normal text-[#5b5f7a]">
          {isSignup
            ? "Set up a space and bring your team in."
            : "Sign in to get back to your spaces."}
        </p>

        <button
          id="btn-google-auth"
          type="button"
          onClick={handleGoogle}
          disabled={googleLoading || loading}
          className={`flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-2xl border border-[#dbeafe] bg-white text-[15px] font-semibold text-[#1A1A2E] transition-[background-color,border-color,transform] duration-200 hover:border-[#7BB4FF] hover:bg-[#f4f9ff] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`}
        >
          {googleLoading ? <Spinner /> : <GoogleIcon />}
          <span>Continue with Google</span>
        </button>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#dbeafe]" />
          <span className="text-[13px] text-[#5b5f7a]">or use your email</span>
          <div className="h-px flex-1 bg-[#dbeafe]" />
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-[#f6cfcf] bg-[#fff5f5] px-4 py-3 text-[14px] leading-snug text-[#b42318]"
          >
            <CircleAlert className="mt-px size-[18px] shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="name" className={LABEL_CLASS}>Full name</label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your name"
                className={INPUT_CLASS}
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className={LABEL_CLASS}>Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@company.com"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className={LABEL_CLASS}>Password</label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={isSignup ? "new-password" : "current-password"}
                required
                minLength={8}
                aria-describedby={isSignup ? "password-hint" : undefined}
                value={password}
                onChange={e => setPassword(e.target.value)}
                className={`${INPUT_CLASS} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className={`absolute right-1.5 top-1.5 flex size-9 cursor-pointer items-center justify-center rounded-xl text-[#5b5f7a] transition-colors hover:bg-[#e0efff] hover:text-[#2F6FEB] ${FOCUS_RING}`}
              >
                {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
              </button>
            </div>
            {isSignup && (
              <p id="password-hint" className="text-[13px] text-[#5b5f7a]">At least 8 characters</p>
            )}
          </div>

          <button
            id={isSignup ? "btn-signup-submit" : "btn-signin-submit"}
            type="submit"
            disabled={loading || googleLoading}
            className={`mt-6 flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[#2F6FEB] to-[#4A8EF0] text-[15px] font-bold text-white shadow-[0_8px_20px_rgba(90,156,248,0.4)] transition-transform duration-150 ease-out hover:scale-[1.01] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100 ${FOCUS_RING}`}
          >
            {loading ? <Spinner /> : null}
            {isSignup ? "Create account" : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-[14px] text-[#5b5f7a]">
          {isSignup ? "Already have an account? " : "New to ConvoCity? "}
          <Link
            href={isSignup ? "/sign-in" : "/sign-up"}
            className={`rounded font-semibold text-[#2F6FEB] underline-offset-4 hover:underline ${FOCUS_RING}`}
          >
            {isSignup ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </div>
    </div>
  );
}
