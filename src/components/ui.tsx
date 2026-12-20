import { cn } from "@/lib/utils";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

/**
 * UI primitives — shared across every page. No page-specific copies.
 * All colors resolve from design tokens (globals.css), never raw hex.
 */

/* ── buttons ── */
type ButtonVariant = "primary" | "gold" | "outline" | "ghost" | "surface" | "danger";
type ButtonSize = "sm" | "md" | "lg";

/**
 * One button system for the whole platform.
 *
 * - Every size keeps a 44px touch target on small screens; `sm` only shrinks to
 *   its compact height from `sm:` up, where a pointer is doing the clicking.
 * - Radius, focus ring and press feedback are defined once here, so a button
 *   never looks like a different component depending on the screen.
 * - `loading` keeps the label in place (no layout jump) and blocks the click.
 */
export function buttonStyles(variant: ButtonVariant = "primary", size: ButtonSize = "md") {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-[12px] font-semibold select-none",
    "transition-[background-color,color,box-shadow,transform] duration-150",
    /* One colour for interactive controls: the CTA violet. The crimson brand
       stays for identity and errors, so a focused control never reads as an
       error (that was the red ring around a valid field). */
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
    "active:translate-y-px active:brightness-95",
    "disabled:opacity-50 disabled:pointer-events-none disabled:active:translate-y-0",
    variant === "primary" &&
      "bg-brand text-white hover:bg-brand-strong shadow-[0_4px_12px_-4px_var(--brand)]",
    variant === "gold" &&
      "bg-gold text-white hover:brightness-110 shadow-[0_4px_12px_-4px_var(--gold)]",
    variant === "outline" &&
      "border border-line bg-transparent text-ink hover:border-brand hover:text-brand",
    variant === "ghost" && "bg-transparent text-ink hover:bg-surface2",
    variant === "surface" && "bg-surface2 text-ink hover:bg-line",
    variant === "danger" && "bg-danger text-white hover:brightness-110",
    size === "sm" && "h-11 px-4 text-sm sm:h-9",
    size === "md" && "h-11 px-6 text-sm",
    size === "lg" && "h-12 px-7 text-[18px] sm:h-13",
  );
}

export function Button({
  variant,
  size,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button className={cn(buttonStyles(variant, size), className)} {...props} />;
}

/* ── cards ── */
export function Card({
  className,
  children,
  hover = false,
  pad = "md",
  id,
}: {
  className?: string;
  children: ReactNode;
  hover?: boolean;
  pad?: "none" | "sm" | "md";
  id?: string;
}) {
  return (
    <div
      id={id}
      className={cn(
        "rounded-[12px] border border-line bg-surface shadow-card",
        // One padding scale for every card: compact on phones, roomier above.
        pad === "none" ? "" : pad === "sm" ? "p-4.5 sm:p-4" : "p-4 sm:p-6",
        hover && "transition-all duration-200 hover:shadow-lift hover:border-brand/40",
        className,
      )}
    >
      {children}
    </div>
  );
}

/* ── badges ── */
type BadgeTone = "brand" | "gold" | "success" | "muted" | "danger" | "outline";
export function Badge({
  tone = "brand",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-2 py-2 text-xs font-semibold leading-normal",
        tone === "brand" && "bg-[var(--brand-soft)] text-[var(--brand-ink)]",
        tone === "gold" && "bg-[var(--gold-soft)] text-[var(--gold-ink)]",
        tone === "success" && "bg-success/10 text-[var(--success)]",
        tone === "danger" && "bg-danger/10 text-danger",
        tone === "muted" && "bg-surface2 text-muted",
        tone === "outline" && "border border-line text-muted",
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ── form controls ── */
export const inputStyles = cn(
  "h-11 w-full rounded-[12px] border border-line bg-surface px-4 text-sm text-ink sm:h-10",
  "placeholder:text-muted/70 transition-colors focus:border-gold outline-none",
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus:border-danger",
);

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputStyles, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea className={cn(inputStyles, "h-auto min-h-24 py-2 resize-y", className)} {...props} />
  );
}

/**
 * A file input that speaks Arabic. The native control prints "Choose File" and
 * "No file chosen" in English inside an Arabic screen, and no CSS can change
 * that text — so the input itself is hidden and the label is ours.
 */
export function FileField({
  label = "اختر ملف",
  emptyLabel = "مفيش ملف مختار",
  fileName,
  className,
  ref,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label?: string;
  emptyLabel?: string;
  fileName?: string | null;
  ref?: Ref<HTMLInputElement>;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-4 py-2 text-xs hover:border-brand/50",
        className,
      )}
    >
      <span className="file-field-chip shrink-0 rounded-[12px] bg-brand px-4 py-2 text-xs font-bold text-white">{label}</span>
      <span className={cn("min-w-0 flex-1 truncate", fileName ? "text-ink" : "text-muted")} dir="auto">
        {fileName || emptyLabel}
      </span>
      <input type="file" ref={ref} className="sr-only" {...props} />
    </label>
  );
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(inputStyles, "appearance-none cursor-pointer pe-9", className)} {...props}>
      {children}
    </select>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  /* Server-safe Field: renders label + child + hint/error text. The
   * interactive ARIA plumbing (aria-invalid + aria-describedby) lives
   * in the client-side Field re-export in ui-field.tsx; using this
   * from a Server Component renders the simpler markup. The
   * appearance is identical either way. */
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold text-muted">{label}</span>
      {children}
      {error ? (
        <span className="block text-xs font-bold text-danger" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="block text-xs text-muted/80">{hint}</span>
      ) : null}
    </label>
  );
}

/* ── feedback ── */
export function EmptyState({
  icon,
  title,
  hint,
  action,
  tone = "muted",
  compact = false,
}: {
  icon: ReactNode;
  title: string;
  hint?: string;
  action?: ReactNode;
  tone?: "muted" | "brand";
  compact?: boolean;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col items-center gap-4 border-dashed text-center",
        compact ? "px-4 py-6" : "px-6 py-10",
      )}
    >
      <div
        className={cn(
          "grid place-items-center rounded-[16px]",
          compact ? "size-10" : "size-12",
          tone === "brand" ? "bg-[var(--brand-soft)] text-brand" : "bg-surface2 text-muted",
        )}
      >
        {icon}
      </div>
      <p className={cn("type-card-heading", compact ? "" : "")}>{title}</p>
      {hint ? (
        <p className={cn("max-w-md text-muted", compact ? "text-sm" : "text-[18px]")}>{hint}</p>
      ) : null}
      {action}
    </Card>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-[12px] bg-surface2", className)} />;
}

export function Progress({
  value,
  variant = "solid",
  className,
}: {
  value: number;
  variant?: "solid";
  className?: string;
}) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface2", className)}>
      <div
        className={cn(
          "h-full rounded-full transition-all duration-700",
          false
            ? "bg-brand"
            : "bg-brand",
        )}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-t border-line", className)} />;
}
