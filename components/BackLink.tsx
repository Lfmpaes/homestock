import Link from "next/link";

// The one "Back" link of page headers.
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link className="add-page-back" href={href}>
      <svg
        aria-hidden="true"
        className="action-icon"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.9"
        viewBox="0 0 24 24"
      >
        <path d="M15.5 5.5 9 12l6.5 6.5" />
        <path d="M10 12h8.5" />
      </svg>
      <span>{label}</span>
    </Link>
  );
}
