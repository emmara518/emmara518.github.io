import Image from "next/image";

/** The platform's own icon set (navy + gold, transparent background).
 *  One component instead of 24 imports in every file. Sizes are explicit so
 *  nothing shifts while the images load. */
const NAMES = [
  "home", "courses", "lesson", "note", "exam", "question-bank", "certificate",
  "wallet", "payment", "code", "subscription", "student", "parent", "teacher",
  "community", "notifications", "reports", "settings", "security", "search",
  "success", "warning", "error", "empty",
] as const;

export type AppIconName = (typeof NAMES)[number];

export function AppIcon({
  name,
  size = 24,
  className = "",
  alt = "",
}: {
  name: AppIconName;
  size?: 24 | 48 | 64 | number;
  className?: string;
  alt?: string;
}) {
  // Every icon ships as a single 256px PNG; next/image serves the right size.
  const src = `/icons/${name}.png`;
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
