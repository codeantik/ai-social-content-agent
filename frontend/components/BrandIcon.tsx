import type { Platform } from "@/lib/types";

const FILL: Record<Platform, string> = { linkedin: "#0a66c2", facebook: "#0866ff", instagram: "#c13584" };

export function BrandIcon({ platform }: { platform: Platform }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect width="24" height="24" rx="5" fill={FILL[platform]} />
      {platform === "facebook" && (
        <path d="M16.5 8H14a1 1 0 0 0-1 1v2h3.5l-.5 3H13v7h-3v-7H8v-3h2V9a4 4 0 0 1 4-4h2.5v3Z" fill="white" />
      )}
      {platform === "linkedin" && (
        <path d="M7 9.5h2.5V17H7V9.5ZM8.25 8.5a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5ZM17 17h-2.5v-3.5c0-1-.4-1.5-1.2-1.5-.8 0-1.3.6-1.3 1.5V17H9.5V9.5H12v1c.4-.7 1.2-1.2 2.2-1.2 1.8 0 2.8 1.2 2.8 3.3V17Z" fill="white" />
      )}
      {platform === "instagram" && (
        <>
          <rect x="5" y="5" width="14" height="14" rx="4" stroke="white" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="3.2" stroke="white" strokeWidth="1.8" />
          <circle cx="16" cy="8" r="1" fill="white" />
        </>
      )}
    </svg>
  );
}
