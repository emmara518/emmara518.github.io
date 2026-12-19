import Image from "next/image";

/** The platform's own icon set, transparent background, one component instead
 *  of 24 imports in every file. Sizes are explicit so nothing shifts while the
 *  images load.
 *
 *  Two variants ship together: `crimson` (the reference site's identity — the
 *  navy art re-coloured, see scripts/icons/recolor.py) and `navy` (Mohamed's
 *  original navy + gold art, kept so the owner can switch back with one prop). */
const NAMES = [
  "home", "courses", "lesson", "note", "exam", "question-bank", "certificate",
  "wallet", "payment", "code", "subscription", "student", "parent", "teacher",
  "community", "notifications", "reports", "settings", "security", "search",
  "success", "warning", "error", "empty",
] as const;

export type AppIconName = (typeof NAMES)[number];

export type AppIconVariant = "crimson" | "navy";

export function AppIcon({
  name,
  size = 24,
  variant = "crimson",
  className = "",
  alt = "",
}: {
  name: AppIconName;
  size?: 24 | 48 | 64 | number;
  variant?: AppIconVariant;
  className?: string;
  alt?: string;
}) {
  // Every icon ships as a single 256px PNG; next/image serves the right size.
  const src = variant === "navy" ? `/icons/${name}.png` : `/icons/crimson/${name}.png`;
  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={className}
      aria-hidden={alt ? undefined : true}
      priority={false}
    />
  );
}
