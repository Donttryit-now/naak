"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthModal } from "./auth-modal";

interface ProfileAuthTriggerProps {
  className?: string;
  iconClassName?: string;
}

export function ProfileAuthTrigger({
  className,
  iconClassName,
}: ProfileAuthTriggerProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkAuth() {
      try {
        const res = await fetch("/api/storefront/auth/me", {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { authenticated?: boolean };
        if (active) {
          setAuthenticated(Boolean(data.authenticated));
        }
      } catch {
        // Leave unauthenticated on transient failure
      }
    }

    void checkAuth();
    const onAuthUpdated = () => {
      void checkAuth();
    };
    window.addEventListener("sj:auth-updated", onAuthUpdated);
    return () => {
      active = false;
      window.removeEventListener("sj:auth-updated", onAuthUpdated);
    };
  }, []);

  function handleClick() {
    if (authenticated) {
      router.push("/account");
      return;
    }
    setIsOpen(true);
  }

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={authenticated ? "My account" : "Login or create account"}
        suppressHydrationWarning
        onClick={handleClick}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill={authenticated ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={iconClassName}
        >
          <circle cx="12" cy="7.75" r="3.75" />
          <path d="M4.75 20.25c0-3.6 3.25-6 7.25-6s7.25 2.4 7.25 6" />
        </svg>
      </button>

      <AuthModal open={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
