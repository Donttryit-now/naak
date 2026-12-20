"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./auth-modal.module.css";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const emailInputId = useId();
  const otpInputId = useId();
  const nameInputId = useId();
  const identifierInputId = useId();
  const passwordInputId = useId();
  const notifyId = useId();

  const [mode, setMode] = useState<"otp" | "password" | "register">("otp");
  const [step, setStep] = useState<"email" | "otp" | "done">("email");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [signedInLabel, setSignedInLabel] = useState("");
  const [notifyUpdates, setNotifyUpdates] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      setErrorMsg("");
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    function handleClose() {
      if (dialog) {
        dialog.returnValue = "";
      }
      setMode("otp");
      setStep("email");
      setOtp("");
      setPassword("");
      setDevOtpHint(null);
      setErrorMsg("");
      onClose();
    }

    dialog.addEventListener("close", handleClose);

    if (
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype)
    ) {
      let pressedOutside = false;

      const isOutsideCard = (event: PointerEvent) => {
        const targetEl = cardRef.current ?? dialog;
        const rect = targetEl.getBoundingClientRect();
        return (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        );
      };

      const onPointerDown = (event: PointerEvent) => {
        pressedOutside = isOutsideCard(event);
      };

      const onPointerUp = (event: PointerEvent) => {
        if (pressedOutside && isOutsideCard(event)) {
          dialog.close();
        }
        pressedOutside = false;
      };

      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);

      return () => {
        dialog.removeEventListener("close", handleClose);
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
    };
  }, [onClose]);

  function finishAuth(label: string) {
    setSignedInLabel(label);
    setStep("done");
    window.dispatchEvent(new Event("sj:auth-updated"));
    window.dispatchEvent(new Event("sj:cart-updated"));
    window.dispatchEvent(new Event("sj:wishlist-updated"));
    onAuthenticated?.();
  }

  async function handleRequestOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(cleaned)) {
      setErrorMsg("Enter a valid email address.");
      return;
    }

    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/storefront/auth/email-otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleaned }),
      });
      const data = (await res.json()) as {
        challengeId?: string;
        devOtpCode?: string;
        error?: { message?: string };
      };
      if (!res.ok || !data.challengeId) {
        setErrorMsg(data.error?.message ?? "Unable to send OTP.");
        return;
      }
      setChallengeId(data.challengeId);
      setDevOtpHint(data.devOtpCode ?? null);
      setStep("otp");
    } catch {
      setErrorMsg("Network error while sending OTP.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const digits = otp.replace(/\D/g, "");
    if (digits.length !== 6) {
      setErrorMsg("Enter the 6-digit verification code.");
      return;
    }

    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/storefront/auth/email-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          challengeId,
          otpCode: digits,
        }),
      });
      const data = (await res.json()) as {
        customer?: { fullName?: string; email?: string | null };
        error?: { message?: string };
      };
      if (!res.ok || !data.customer) {
        setErrorMsg(data.error?.message ?? "Invalid OTP code.");
        return;
      }
      finishAuth(data.customer.email || data.customer.fullName || email.trim());
    } catch {
      setErrorMsg("Network error while verifying OTP.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasswordLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!identifier.trim() || password.length < 8) {
      setErrorMsg("Enter your email and password (min 8 characters).");
      return;
    }

    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/storefront/auth/password-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });
      const data = (await res.json()) as {
        customer?: { fullName?: string; email?: string | null; phone?: string };
        error?: { message?: string };
      };
      if (!res.ok || !data.customer) {
        setErrorMsg(data.error?.message ?? "Invalid credentials.");
        return;
      }
      finishAuth(
        data.customer.fullName || data.customer.email || data.customer.phone || ""
      );
    } catch {
      setErrorMsg("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedEmail = email.trim().toLowerCase();
    if (fullName.trim().length < 2) {
      setErrorMsg("Enter your full name.");
      return;
    }
    if (!EMAIL_PATTERN.test(cleanedEmail)) {
      setErrorMsg("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters.");
      return;
    }

    setErrorMsg("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/storefront/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: cleanedEmail,
          password,
        }),
      });
      const data = (await res.json()) as {
        customer?: { fullName?: string; email?: string | null };
        error?: { message?: string };
      };
      if (!res.ok || !data.customer) {
        setErrorMsg(data.error?.message ?? "Unable to create account.");
        return;
      }
      finishAuth(data.customer.fullName || data.customer.email || cleanedEmail);
    } catch {
      setErrorMsg("Network error while creating account.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className={styles.wrapper}>
        <button
          type="button"
          className={styles.closeCircleButton}
          aria-label="Close login modal"
          autoFocus
          onClick={() => dialogRef.current?.close()}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="5" y1="5" x2="19" y2="19" />
            <line x1="19" y1="5" x2="5" y2="19" />
          </svg>
        </button>

        <div ref={cardRef} className={styles.card}>
          <div className={styles.mediaBox}>
            <Image
              src="/images/hero-silver.jpg"
              alt="925 sterling silver jewellery showcase"
              fill
              sizes="(max-width: 480px) 100vw, 400px"
              className={styles.mediaImage}
            />
          </div>

          <div className={styles.body}>
            <h1 id={titleId} className="visually-hidden">
              Login to Silver Jewellery
            </h1>

            {step !== "done" && mode === "otp" && step === "email" ? (
              <form
                className={styles.form}
                onSubmit={(e) => void handleRequestOtp(e)}
                noValidate
              >
                <label htmlFor={emailInputId} className="visually-hidden">
                  Email address
                </label>
                <div className={styles.inputRow}>
                  <input
                    id={emailInputId}
                    type="email"
                    autoComplete="email"
                    placeholder="Enter your email address"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    className={styles.textInput}
                  />
                  <button
                    type="submit"
                    className={styles.loginButton}
                    disabled={submitting}
                  >
                    {submitting ? "..." : "Login"}
                  </button>
                </div>
                {errorMsg ? (
                  <p className={styles.errorText} role="alert">
                    {errorMsg}
                  </p>
                ) : null}
                <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className={styles.changeEmailButton}
                    onClick={() => {
                      setMode("password");
                      setErrorMsg("");
                    }}
                  >
                    Sign in with password
                  </button>
                  <button
                    type="button"
                    className={styles.changeEmailButton}
                    onClick={() => {
                      setMode("register");
                      setErrorMsg("");
                    }}
                  >
                    Create account
                  </button>
                </div>
              </form>
            ) : null}

            {step !== "done" && mode === "otp" && step === "otp" ? (
              <form
                className={styles.form}
                onSubmit={(e) => void handleVerifyOtp(e)}
                noValidate
              >
                <div className={styles.otpMetaRow}>
                  <span className={styles.otpHint}>
                    Code sent to {email.trim()}
                    {devOtpHint ? ` (dev: ${devOtpHint})` : ""}
                  </span>
                  <button
                    type="button"
                    className={styles.changeEmailButton}
                    onClick={() => {
                      setStep("email");
                      setOtp("");
                      setDevOtpHint(null);
                      setErrorMsg("");
                    }}
                  >
                    Change
                  </button>
                </div>
                <label htmlFor={otpInputId} className="visually-hidden">
                  6-digit verification code
                </label>
                <div className={styles.inputRow}>
                  <input
                    id={otpInputId}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={(event) => {
                      setOtp(event.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    className={styles.textInput}
                  />
                  <button
                    type="submit"
                    className={styles.loginButton}
                    disabled={submitting}
                  >
                    {submitting ? "..." : "Verify"}
                  </button>
                </div>
                {errorMsg ? (
                  <p className={styles.errorText} role="alert">
                    {errorMsg}
                  </p>
                ) : null}
              </form>
            ) : null}

            {step !== "done" && mode === "password" ? (
              <form
                className={styles.form}
                onSubmit={(e) => void handlePasswordLogin(e)}
                noValidate
              >
                <label htmlFor={identifierInputId} className="visually-hidden">
                  Email address
                </label>
                <div className={styles.inputRow}>
                  <input
                    id={identifierInputId}
                    type="text"
                    autoComplete="username"
                    placeholder="Email address"
                    value={identifier}
                    onChange={(event) => {
                      setIdentifier(event.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    className={styles.textInput}
                  />
                </div>
                <label htmlFor={passwordInputId} className="visually-hidden">
                  Password
                </label>
                <div className={styles.inputRow}>
                  <input
                    id={passwordInputId}
                    type="password"
                    autoComplete="current-password"
                    placeholder="Password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    className={styles.textInput}
                  />
                  <button
                    type="submit"
                    className={styles.loginButton}
                    disabled={submitting}
                  >
                    {submitting ? "..." : "Login"}
                  </button>
                </div>
                {errorMsg ? (
                  <p className={styles.errorText} role="alert">
                    {errorMsg}
                  </p>
                ) : null}
                <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className={styles.changeEmailButton}
                    onClick={() => {
                      setMode("otp");
                      setStep("email");
                      setErrorMsg("");
                    }}
                  >
                    Use Email OTP
                  </button>
                  <button
                    type="button"
                    className={styles.changeEmailButton}
                    onClick={() => {
                      setMode("register");
                      setErrorMsg("");
                    }}
                  >
                    Create account
                  </button>
                </div>
              </form>
            ) : null}

            {step !== "done" && mode === "register" ? (
              <form
                className={styles.form}
                onSubmit={(e) => void handleRegister(e)}
                noValidate
              >
                <label htmlFor={nameInputId} className="visually-hidden">
                  Full name
                </label>
                <div className={styles.inputRow}>
                  <input
                    id={nameInputId}
                    type="text"
                    autoComplete="name"
                    placeholder="Full name"
                    value={fullName}
                    onChange={(event) => {
                      setFullName(event.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    className={styles.textInput}
                  />
                </div>
                <label htmlFor={emailInputId} className="visually-hidden">
                  Email address
                </label>
                <div className={styles.inputRow}>
                  <input
                    id={emailInputId}
                    type="email"
                    autoComplete="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    className={styles.textInput}
                  />
                </div>
                <label htmlFor={passwordInputId} className="visually-hidden">
                  Password
                </label>
                <div className={styles.inputRow}>
                  <input
                    id={passwordInputId}
                    type="password"
                    autoComplete="new-password"
                    placeholder="Create password (min 8 chars)"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      if (errorMsg) setErrorMsg("");
                    }}
                    className={styles.textInput}
                  />
                  <button
                    type="submit"
                    className={styles.loginButton}
                    disabled={submitting}
                  >
                    {submitting ? "..." : "Sign Up"}
                  </button>
                </div>
                {errorMsg ? (
                  <p className={styles.errorText} role="alert">
                    {errorMsg}
                  </p>
                ) : null}
                <button
                  type="button"
                  className={styles.changeEmailButton}
                  style={{ alignSelf: "flex-start" }}
                  onClick={() => {
                    setMode("otp");
                    setStep("email");
                    setErrorMsg("");
                  }}
                >
                  Back to Email OTP
                </button>
              </form>
            ) : null}

            {step === "done" ? (
              <div className={styles.successBox}>
                <p className={styles.successTitle}>You are signed in</p>
                <p className={styles.successCopy}>
                  Welcome back, {signedInLabel}.
                </p>
                <button
                  type="button"
                  className={styles.continueButton}
                  onClick={() => dialogRef.current?.close()}
                >
                  Continue Shopping
                </button>
              </div>
            ) : null}

            <label htmlFor={notifyId} className={styles.notifyRow}>
              <input
                id={notifyId}
                type="checkbox"
                checked={notifyUpdates}
                onChange={(event) => setNotifyUpdates(event.target.checked)}
                className={styles.checkbox}
              />
              <span className={styles.notifyText}>
                Notify me for Updates and Offers
              </span>
            </label>

            <p className={styles.legalNote}>
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={styles.infoIcon}
              >
                <circle cx="12" cy="12" r="9" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span>
                By proceeding, you are agreeing to our{" "}
                <Link
                  href="/policies/terms"
                  className={styles.legalLink}
                  onClick={() => dialogRef.current?.close()}
                >
                  T&amp;C
                </Link>{" "}
                and{" "}
                <Link
                  href="/policies/privacy"
                  className={styles.legalLink}
                  onClick={() => dialogRef.current?.close()}
                >
                  Privacy Policy
                </Link>
                .
              </span>
            </p>
          </div>
        </div>
      </div>
    </dialog>
  );
}
