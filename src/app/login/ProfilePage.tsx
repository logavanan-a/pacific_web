"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { StoreProvider } from "@/components/Store";
import { ProfileAddresses } from "./ProfileAddresses";
import { ProfileReturns } from "@/components/ProfileReturns";
import { ProfileWallet } from "@/components/ProfileWallet";
import { Spinner } from "@/components/Spinner";
import { API_BASE_URL as AUTH_API_BASE_URL } from "@/config/api";
import styles from "../profile/profile.module.css";

const PROFILE_API_URL = `${AUTH_API_BASE_URL}/profile/`;
const PROFILE_OTP_URL = `${AUTH_API_BASE_URL}/profile/send-otp/`;
const PROFILE_DEACTIVATE_URL = `${AUTH_API_BASE_URL}/profile/deactivate/`;
const LOGOUT_URL = `${AUTH_API_BASE_URL}/logout/`;

type ProfileData = Record<string, unknown>;
type ProfileFields = {
  firstName: string;
  lastName: string;
  gender: string;
  email: string;
  mobile: string;
};
type ProfileSection = "personal" | "email" | "mobile";

class ProfileApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ProfileApiError";
  }
}

const profileRequests = new Map<string, Promise<ProfileData>>();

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

async function requestProfile(
  accessToken: string,
  method: "GET" | "PATCH" | "POST",
  payload?: Record<string, string>,
  url: string = PROFILE_API_URL,
): Promise<ProfileData> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(payload ? { "Content-Type": "application/json" } : {}),
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
  } catch {
    throw new ProfileApiError("Unable to connect. Check your connection and try again.", 0);
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ProfileApiError("The profile service returned an unreadable response.", response.status);
  }

  if (!response.ok) {
    throw new ProfileApiError(
      responseMessage(data, "Unable to load or update your profile. Please try again."),
      response.status,
    );
  }
  if (url !== PROFILE_API_URL) return {};
  if (!isRecord(data) || data.success !== true || !isRecord(data.profile)) {
    throw new ProfileApiError("The profile service returned an unexpected response.", response.status);
  }

  return data.profile;
}

function getProfile(accessToken: string): Promise<ProfileData> {
  const pendingRequest = profileRequests.get(accessToken);
  if (pendingRequest) return pendingRequest;

  const request = requestProfile(accessToken, "GET");
  profileRequests.set(accessToken, request);
  request.then(
    () => {
      if (profileRequests.get(accessToken) === request) profileRequests.delete(accessToken);
    },
    () => {
      if (profileRequests.get(accessToken) === request) profileRequests.delete(accessToken);
    },
  );
  return request;
}

function readString(profile: ProfileData, key: string): string {
  const value = profile[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

function normalizeGender(value: string): string {
  const normalized = value.toLowerCase();
  if (normalized === "m" || normalized === "male") return "Male";
  if (normalized === "f" || normalized === "female") return "Female";
  return value;
}

function genderForApi(value: string): string {
  return value.toLowerCase();
}

function toProfileFields(profile: ProfileData): ProfileFields {
  return {
    firstName: readString(profile, "first_name"),
    lastName: readString(profile, "last_name"),
    gender: normalizeGender(readString(profile, "gender")),
    email: readString(profile, "email"),
    mobile: readString(profile, "mobile"),
  };
}

/** The phone and tablet side bar picks a tab through the address: /profile?tab=addresses */
function TabFromUrl({ onTab }: { onTab: (tab: "profile" | "addresses") => void }) {
  const tab = useSearchParams().get("tab");
  useEffect(() => onTab(tab === "addresses" ? "addresses" : "profile"), [tab, onTab]);
  return null;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [saved, setSaved] = useState<ProfileFields>({
    firstName: "",
    lastName: "",
    gender: "",
    email: "",
    mobile: "",
  });
  const [draft, setDraft] = useState<ProfileFields>(saved);
  const [editing, setEditing] = useState<ProfileSection | null>(null);
  const [saving, setSaving] = useState<ProfileSection | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"profile" | "addresses" | "wallet" | "returns">("profile");
  const [otp, setOtp] = useState("");
  const [otpSentFor, setOtpSentFor] = useState<ProfileSection | null>(null);

  useEffect(() => {
    let active = true;
    const accessToken = localStorage.getItem("access");

    if (!accessToken) {
      router.replace("/login");
      return () => {
        active = false;
      };
    }

    void getProfile(accessToken)
      .then((data) => {
        if (!active) return;
        const fields = toProfileFields(data);
        setProfile(data);
        setSaved(fields);
        setDraft(fields);
        setLoadError("");
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof ProfileApiError && error.status === 401) {
          localStorage.removeItem("access");
          localStorage.removeItem("refresh");
          router.replace("/login");
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Unable to load your profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  function startEditing(section: ProfileSection) {
    setDraft(saved);
    setEditing(section);
    setOtp("");
    setOtpSentFor(null);
    setNotice("");
  }

  function cancelEditing() {
    setDraft(saved);
    setEditing(null);
    setOtp("");
    setOtpSentFor(null);
    setNotice("");
  }

  function clearSession() {
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
    router.replace("/login");
  }

  async function handleLogout() {
    const refresh = localStorage.getItem("refresh");
    try {
      await fetch(LOGOUT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });
    } catch {
      /* clear locally regardless */
    }
    clearSession();
  }

  async function handleDeactivate() {
    if (!window.confirm("Deactivate your account? You will be logged out and can't sign in until it is reactivated.")) return;
    const accessToken = localStorage.getItem("access");
    if (!accessToken) return clearSession();
    try {
      await requestProfile(accessToken, "POST", { refresh: localStorage.getItem("refresh") ?? "" }, PROFILE_DEACTIVATE_URL);
      clearSession();
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to deactivate your account.");
    }
  }

  async function saveSection(event: FormEvent<HTMLFormElement>, section: ProfileSection) {
    event.preventDefault();
    const accessToken = localStorage.getItem("access");
    if (!accessToken || !profile) {
      router.replace("/login");
      return;
    }

    let payload: Record<string, string>;
    if (section === "personal") {
      payload = {
        first_name: draft.firstName.trim(),
        last_name: draft.lastName.trim(),
        gender: genderForApi(draft.gender),
      };
    } else if (section === "email") {
      payload = { email: draft.email.trim() };
    } else {
      payload = { mobile: draft.mobile.trim() };
    }

    setSaving(section);
    setNotice("");
    setLoadError("");
    try {
      if (section !== "personal") {
        const value = payload[section];
        if (value === saved[section]) {
          setEditing(null);
          return;
        }
        if (otpSentFor !== section) {
          await requestProfile(accessToken, "POST", { field: section, value }, PROFILE_OTP_URL);
          setOtpSentFor(section);
          setOtp("");
          setNotice(`OTP sent to your new ${section}. Enter it below to verify.`);
          return;
        }
        payload.otp = otp.trim();
      }
      const updatedProfile = await requestProfile(accessToken, "PATCH", payload);
      const fields = toProfileFields(updatedProfile);
      setProfile(updatedProfile);
      setSaved(fields);
      setDraft(fields);
      setEditing(null);
      setOtp("");
      setOtpSentFor(null);
      setNotice("Profile updated successfully.");
    } catch (error) {
      if (error instanceof ProfileApiError && error.status === 401) {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        router.replace("/login");
        return;
      }
      setLoadError(error instanceof Error ? error.message : "Unable to update your profile.");
    } finally {
      setSaving(null);
    }
  }

  function retryLoading() {
    setLoading(true);
    setLoadError("");
    const accessToken = localStorage.getItem("access");
    if (!accessToken) {
      router.replace("/login");
      return;
    }

    void requestProfile(accessToken, "GET")
      .then((data) => {
        const fields = toProfileFields(data);
        setProfile(data);
        setSaved(fields);
        setDraft(fields);
        setLoadError("");
      })
      .catch((error: unknown) => {
        if (error instanceof ProfileApiError && error.status === 401) {
          localStorage.removeItem("access");
          localStorage.removeItem("refresh");
          router.replace("/login");
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Unable to load your profile.");
      })
      .finally(() => setLoading(false));
  }

  const isEditing = (section: ProfileSection) => editing === section;

  return (
    <StoreProvider>
      <Header />
      <Suspense>
        <TabFromUrl onTab={setTab} />
      </Suspense>
      <main className={styles.page}>
        <div className={`${styles.content} ${styles.wide}`}>
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "profile" },
            ]}
          />
          <div className={styles.pageHeading}>
            <div>
              <p className={styles.eyebrow}>YOUR ACCOUNT</p>
              <h1 id="profile-title">Your profile</h1>
              <p className={styles.intro}>The details that make your next order yours.</p>
            </div>
            <Link className={styles.backLink} href="/">Back to the store <span aria-hidden="true">→</span></Link>
          </div>

          <div className={styles.shell}>
            <aside className={styles.sidebar}>
              <div className={styles.sidebarUser}>
                <span className={styles.avatar} aria-hidden="true">{(saved.firstName || "U").charAt(0).toUpperCase()}</span>
                <span><small>Hello,</small><strong>{[saved.firstName, saved.lastName].filter(Boolean).join(" ") || "there"}</strong></span>
              </div>
              <Link className={styles.sideLink} href="/orders">MY ORDERS</Link>
              <button className={`${styles.sideLink} ${tab === "wallet" ? styles.sideLinkActive : ""}`} onClick={() => setTab("wallet")} type="button">STORE WALLET</button>
              <Link className={styles.sideLink} href="/coupons">COUPON DETAILS</Link>
              <button className={`${styles.sideLink} ${tab === "returns" ? styles.sideLinkActive : ""}`} onClick={() => setTab("returns")} type="button">RETURN / EXCHANGE</button>
              <button className={`${styles.sideLink} ${tab === "profile" ? styles.sideLinkActive : ""}`} onClick={() => setTab("profile")} type="button">PROFILE INFORMATION</button>
              <button className={`${styles.sideLink} ${tab === "addresses" ? styles.sideLinkActive : ""}`} onClick={() => setTab("addresses")} type="button">MANAGE ADDRESSES</button>
              <button className={`${styles.sideLink} ${styles.sideLinkDanger}`} onClick={() => void handleLogout()} type="button">LOGOUT</button>
            </aside>
            <div className={styles.mainCol}>
          {tab === "addresses" ? (
            <ProfileAddresses />
          ) : tab === "wallet" ? (
            <ProfileWallet />
          ) : tab === "returns" ? (
            <ProfileReturns />
          ) : loading ? (
            <Spinner />
          ) : loadError && !profile ? (
            <section className={styles.feedbackCard} aria-live="polite">
              <p className={styles.error} role="alert">{loadError}</p>
              <button className={styles.primaryButton} onClick={retryLoading} type="button">Try again</button>
            </section>
          ) : profile ? (
            <section className={styles.profileCard} aria-labelledby="profile-title">
              {loadError && <p className={styles.error} role="alert">{loadError}</p>}
              {notice && <p className={styles.notice} role="status">{notice}</p>}

              <section className={styles.profileSection} aria-labelledby="personal-title">
                <header className={styles.sectionHeading}>
                  <h2 id="personal-title">Personal information</h2>
                  {!isEditing("personal") && (
                    <button className={styles.editButton} disabled={editing !== null || saving !== null} onClick={() => startEditing("personal")} type="button">Edit</button>
                  )}
                </header>
                <form onSubmit={(event) => void saveSection(event, "personal")}>
                  <div className={styles.fieldGrid}>
                    <label className={styles.field} htmlFor="first-name">
                      <span>First name</span>
                      <input
                        autoComplete="given-name"
                        id="first-name"
                        onChange={(event) => setDraft({ ...draft, firstName: event.target.value })}
                        readOnly={!isEditing("personal")}
                        required
                        value={draft.firstName}
                      />
                    </label>
                    <label className={styles.field} htmlFor="last-name">
                      <span>Last name</span>
                      <input
                        autoComplete="family-name"
                        id="last-name"
                        onChange={(event) => setDraft({ ...draft, lastName: event.target.value })}
                        readOnly={!isEditing("personal")}
                        required
                        value={draft.lastName}
                      />
                    </label>
                  </div>
                  <fieldset className={styles.genderField} disabled={!isEditing("personal") || saving === "personal"}>
                    <legend>Your gender</legend>
                    <label><input checked={draft.gender === "Male"} name="gender" onChange={() => setDraft({ ...draft, gender: "Male" })} type="radio" value="Male" /> Male</label>
                    <label><input checked={draft.gender === "Female"} name="gender" onChange={() => setDraft({ ...draft, gender: "Female" })} type="radio" value="Female" /> Female</label>
                  </fieldset>
                  {isEditing("personal") && (
                    <div className={styles.actions}>
                      <button className={styles.primaryButton} disabled={saving === "personal"} type="submit">
                        {saving === "personal" ? "Saving…" : "Save changes"}
                      </button>
                      <button className={styles.secondaryButton} disabled={saving === "personal"} onClick={cancelEditing} type="button">Cancel</button>
                    </div>
                  )}
                </form>
              </section>

              <section className={styles.profileSection} aria-labelledby="email-title">
                <header className={styles.sectionHeading}>
                  <h2 id="email-title">Email address</h2>
                  {!isEditing("email") && (
                    <button className={styles.editButton} disabled={editing !== null || saving !== null} onClick={() => startEditing("email")} type="button">Edit</button>
                  )}
                </header>
                <form className={styles.singleFieldForm} onSubmit={(event) => void saveSection(event, "email")}>
                  <label className={styles.field} htmlFor="profile-email">
                    <span>Email address</span>
                    <input
                      autoComplete="email"
                      id="profile-email"
                      onChange={(event) => setDraft({ ...draft, email: event.target.value })}
                      readOnly={!isEditing("email") || otpSentFor === "email"}
                      type="email"
                      value={draft.email}
                    />
                  </label>
                  {isEditing("email") && otpSentFor === "email" && (
                    <div className={styles.otpBox}>
                      <p>Enter the 6-digit OTP sent to <strong>{draft.email}</strong></p>
                      <label className={styles.field} htmlFor="email-otp">
                        <span>OTP</span>
                        <input autoComplete="one-time-code" id="email-otp" inputMode="numeric" maxLength={6} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} required value={otp} />
                      </label>
                      <button className={styles.linkButton} disabled={saving !== null} onClick={() => setOtpSentFor(null)} type="button">Change email / resend OTP</button>
                    </div>
                  )}
                  {isEditing("email") && (
                    <div className={styles.actions}>
                      <button className={styles.primaryButton} disabled={saving === "email"} type="submit">
                        {saving === "email" ? "Please wait…" : otpSentFor === "email" ? "Verify & save" : "Send OTP"}
                      </button>
                      <button className={styles.secondaryButton} disabled={saving === "email"} onClick={cancelEditing} type="button">Cancel</button>
                    </div>
                  )}
                </form>
              </section>

              <section className={styles.profileSection} aria-labelledby="mobile-title">
                <header className={styles.sectionHeading}>
                  <h2 id="mobile-title">Mobile number</h2>
                  {!isEditing("mobile") && (
                    <button className={styles.editButton} disabled={editing !== null || saving !== null} onClick={() => startEditing("mobile")} type="button">Edit</button>
                  )}
                </header>
                <form className={styles.singleFieldForm} onSubmit={(event) => void saveSection(event, "mobile")}>
                  <label className={styles.field} htmlFor="profile-mobile">
                    <span>Mobile number</span>
                    <input
                      autoComplete="tel"
                      id="profile-mobile"
                      inputMode="tel"
                      onChange={(event) => setDraft({ ...draft, mobile: event.target.value })}
                      readOnly={!isEditing("mobile") || otpSentFor === "mobile"}
                      type="tel"
                      value={draft.mobile}
                    />
                  </label>
                  {isEditing("mobile") && otpSentFor === "mobile" && (
                    <div className={styles.otpBox}>
                      <p>Enter the 6-digit OTP sent to <strong>{draft.mobile}</strong></p>
                      <label className={styles.field} htmlFor="mobile-otp">
                        <span>OTP</span>
                        <input autoComplete="one-time-code" id="mobile-otp" inputMode="numeric" maxLength={6} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} required value={otp} />
                      </label>
                      <button className={styles.linkButton} disabled={saving !== null} onClick={() => setOtpSentFor(null)} type="button">Change mobile / resend OTP</button>
                    </div>
                  )}
                  {isEditing("mobile") && (
                    <div className={styles.actions}>
                      <button className={styles.primaryButton} disabled={saving === "mobile"} type="submit">
                        {saving === "mobile" ? "Please wait…" : otpSentFor === "mobile" ? "Verify & save" : "Send OTP"}
                      </button>
                      <button className={styles.secondaryButton} disabled={saving === "mobile"} onClick={cancelEditing} type="button">Cancel</button>
                    </div>
                  )}
                </form>
              </section>

              <section className={styles.dangerZone}>
                <p>Deactivating your account logs you out everywhere. Your orders and addresses are kept.</p>
                <button className={styles.dangerButton} onClick={() => void handleDeactivate()} type="button">Deactivate Account</button>
              </section>

              <section className={styles.faq}>
                <h3>FAQs</h3>
                <p><strong>What happens when I update my email or mobile number?</strong><br />We send a one-time password to the new email or number. It is updated only after you verify it.</p>
                <p><strong>What happens when I deactivate my account?</strong><br />You are logged out and can&apos;t sign in until the account is reactivated. Order history is not deleted.</p>
              </section>
            </section>
          ) : null}
            </div>
          </div>
        </div>
      </main>
    </StoreProvider>
  );
}
