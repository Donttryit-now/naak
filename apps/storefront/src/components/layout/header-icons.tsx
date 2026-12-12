import type { SVGProps } from "react";

/**
 * Decorative header icons; wrapped interactive controls provide accessible names.
 */
export function SearchIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="21.5"
      height="24"
      viewBox="0 0 21.5 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="9.25" cy="10.5" r="6.75" />
      <line x1="14.2" y1="15.45" x2="19.5" y2="20.75" />
    </svg>
  );
}

export function MenuIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

export function CloseIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <line x1="5" y1="5" x2="19" y2="19" />
      <line x1="19" y1="5" x2="5" y2="19" />
    </svg>
  );
}

export function ProfileIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="7.75" r="3.75" />
      <path d="M4.75 20.25c0-3.6 3.25-6 7.25-6s7.25 2.4 7.25 6" />
    </svg>
  );
}

export function WishlistIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M12 20.25s-7.25-4.65-9-9.25C1.85 8 3.6 4.75 6.95 4.75c2.05 0 3.75 1.15 5.05 2.85 1.3-1.7 3-2.85 5.05-2.85 3.35 0 5.1 3.25 3.95 6.25-1.75 4.6-9 9.25-9 9.25Z" />
    </svg>
  );
}

export function CartBagIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M5.25 8.5h13.5l1 11.25a1.5 1.5 0 0 1-1.5 1.5H5.75a1.5 1.5 0 0 1-1.5-1.5l1-11.25Z" />
      <path d="M8.5 8.5V6.75a3.5 3.5 0 0 1 7 0V8.5" />
    </svg>
  );
}
