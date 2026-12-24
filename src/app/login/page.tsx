"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Breadcrumb } from "@/components/Breadcrumb";
import { getClientSessionKey, setAuthTokens } from "@/lib/clientSession";
import { useRouter } from "next/navigation";
import styles from "./login.module.css";
import { API_BASE_URL } from "@/config/api";


type AuthResponse = {
  access?: string;
  refresh?: string;
  message?: string;
  detail?: string;
  [key: string]: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function responseMessage(value: unknown, fallback: string): string {
  if (!isRecord(value)) return fallback;

  for (const key of ["message", "detail", "non_field_errors"]) {
    const message = value[key];
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      return message.join(" ");
    }
  }

  const fieldErrors = Object.values(value).flatMap((errors) =>
    Array.isArray(errors) ? errors.filter((item): item is string => typeof item === "string") : [],
  );
  return fieldErrors.length ? fieldErrors.join(" ") : fallback;
}

async function postAuth(path: string, payload: Record<string, string>): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data: unknown = await response.json();

  if (!response.ok) {
    throw new Error(responseMessage(data, "We couldn’t complete that request. Please try again."));
  }
  if (!isRecord(data)) {
    throw new Error("The server returned an unexpected response. Please try again.");
  }

  return data;
}

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<"mobile" | "otp">("mobile");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const normalizedMobile = mobile.replace(/\D/g, "");

  async function requestOtp() {
    setError("");
    setNotice("");

    if (!/^\d{10}$/.test(normalizedMobile)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await postAuth("send-otp/", { mobile: normalizedMobile });
      setMobile(normalizedMobile);
      setStep("otp");
      setNotice(data.message ?? "Your verification code is on its way.");
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : "Unable to connect. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function sendOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await requestOtp();
  }

  async function verifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit verification code.");
      return;
    }

    setIsSubmitting(true);
    try {
      const sessionKey = getClientSessionKey();
      const data = await postAuth("verify-otp/", {
        mobile: normalizedMobile,
        otp,
        ...(sessionKey ? { session_key: sessionKey } : {}),
      });
      if (typeof data.access !== "string" || typeof data.refresh !== "string") {
        throw new Error("The server did not return login tokens. Please try again.");
      }

      setAuthTokens(data.access, data.refresh);
      const nextUrl = (() => {
        try {
          const param = new URLSearchParams(window.location.search).get("next") ?? "";
          return param.startsWith("/") && !param.startsWith("//") ? param : "/";
        } catch {
          return "/";
        }
      })();
      router.replace(nextUrl);
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : "Unable to connect. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <Link className={styles.brand} href="/" aria-label="Pacific home">
          PACIFIC<span>.</span>
        </Link>
        <Link className={styles.backLink} href="/">Back to the store</Link>
      </header>

      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "login" },
        ]}
      />

      <section className={styles.loginCard} aria-labelledby="login-title">
        <aside className={styles.storyPanel}>
          <div className={styles.storyTopline}>
            <span className={styles.statusDot} />
            THE GOOD STUFF, ON REPEAT
          </div>
          <div className={styles.storyCopy}>
            <p className={styles.eyebrow}>MADE FOR YOUR DAYS OFF</p>
            <h1>Good days<br />start with<br /><span>what you wear.</span></h1>
            <p className={styles.storyText}>
              Sign in for first dibs on new drops, easy checkout, and all your favourites in one place.
            </p>
          </div>
          <div className={styles.stamp} aria-hidden="true">
            <span>FIELD</span>
            <span>DAY</span>
            <i>EST. EVERY FRIDAY</i>
          </div>
          <span className={styles.storyNumber} aria-hidden="true">01 / 03</span>
        </aside>

        <div className={styles.formPanel}>
          <div className={styles.formContent}>
            <div className={styles.stepLabel}>
              <span className={styles.stepIcon} aria-hidden="true">
                {step === "mobile" ? (
                  <svg viewBox="0 0 24 24"><path d="M7 3.75h10a1.5 1.5 0 0 1 1.5 1.5v13.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5V5.25A1.5 1.5 0 0 1 7 3.75Z" /><path d="M10 17.25h4" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" /></svg>
                )}
              </span>
              <span>{step === "mobile" ? "YOUR ACCOUNT, YOUR WAY" : "ONE QUICK CHECK"}</span>
            </div>

            <h2 id="login-title">
              {step === "mobile" ? "Welcome back." : "Check your phone."}
            </h2>
            <p className={styles.intro}>
              {step === "mobile"
                ? "Enter your mobile number and we’ll send you a one-time code to sign in."
                : <>We sent a 6-digit code to <strong>{mobile}</strong>. Pop it in below to finish signing in.</>}
            </p>

            {notice && <p className={styles.notice} role="status">{notice}</p>}
            {error && <p className={styles.error} role="alert">{error}</p>}

            {step === "mobile" ? (
              <form className={styles.form} onSubmit={sendOtp}>
                <label className={styles.fieldLabel} htmlFor="mobile">10-digit mobile number</label>
                <div className={styles.mobileField}>
                  <span className={styles.countryCode} aria-hidden="true">☎</span>
                  <input
                    autoComplete="tel-national"
                    id="mobile"
                    inputMode="numeric"
                    name="mobile"
                    onChange={(event) => setMobile(event.target.value.replace(/\D/g, "").slice(0, 10))}
                    placeholder="98765 43210"
                    required
                    type="tel"
                    value={mobile}
                  />
                </div>
                <button className={styles.submitButton} disabled={isSubmitting} type="submit">
                  {isSubmitting ? "Sending your code..." : "Continue with mobile"}
                  {!isSubmitting && <span aria-hidden="true">→</span>}
                </button>
              </form>
            ) : (
              <form className={styles.form} onSubmit={verifyOtp}>
                <label className={styles.fieldLabel} htmlFor="otp">6-digit verification code</label>
                <input
                  autoComplete="one-time-code"
                  className={styles.otpInput}
                  id="otp"
                  inputMode="numeric"
                  maxLength={6}
                  name="otp"
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  pattern="\d{6}"
                  placeholder="· · · · · ·"
                  required
                  type="text"
                  value={otp}
                />
                <button className={styles.submitButton} disabled={isSubmitting} type="submit">
                  {isSubmitting ? "Verifying..." : "Verify & sign in"}
                  {!isSubmitting && <span aria-hidden="true">→</span>}
                </button>
                <div className={styles.otpActions}>
                  <button
                    className={styles.textButton}
                    disabled={isSubmitting}
                    onClick={() => {
                      setStep("mobile");
                      setOtp("");
                      setError("");
                      setNotice("");
                    }}
                    type="button"
                  >
                    Change number
                  </button>
                  <button
                    className={styles.textButton}
                    disabled={isSubmitting}
                    onClick={() => void requestOtp()}
                    type="button"
                  >
                    Resend code
                  </button>
                </div>
              </form>
            )}

            <p className={styles.privacy}>
              By continuing, you agree to our terms and privacy policy.
            </p>
          </div>
          <div className={styles.formFooter}>
            <span>GOOD CLOTHES. GOOD COMPANY.</span>
            <span>© PACIFIC</span>
          </div>
        </div>
      </section>
    </main>
  );
}
