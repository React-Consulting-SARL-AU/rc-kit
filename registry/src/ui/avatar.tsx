import { Avatar as BaseAvatar } from "@base-ui/react/avatar"
import { cn } from "@/lib/utils"

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl"

export type AvatarTone = "ink" | "accent" | "soft"

const SIZES: Record<AvatarSize, string> = {
  xs: "size-6 text-xs",
  sm: "size-8 text-sm",
  md: "size-10 text-base",
  lg: "size-16 text-2xl",
  xl: "size-24 text-4xl",
}

const PIXELS: Record<AvatarSize, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 64,
  xl: 96,
}

const TONES: Record<AvatarTone, string> = {
  ink: "bg-ink text-chalk",
  accent: "bg-accent text-accent-ink",
  soft: "bg-accent-soft text-accent-deep",
}

const WORD_RE = /\s+/

export function initials(name: string): string {
  return name
    .trim()
    .split(WORD_RE)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
}

export interface AvatarProps {
  className?: string
  /** A colour the person picked, behind the initials when there is no picture. */
  color?: string
  image?: string | null
  name: string
  size?: AvatarSize
  tone?: AvatarTone
}

export function Avatar({
  name,
  image,
  color,
  size = "md",
  tone = "ink",
  className,
}: AvatarProps) {
  return (
    <BaseAvatar.Root
      aria-hidden="true"
      className={cn(
        "relative grid shrink-0 select-none place-items-center overflow-hidden rounded-full font-semibold leading-none",
        SIZES[size],
        color ? "text-chalk" : TONES[tone],
        className
      )}
      style={color ? { backgroundColor: color } : undefined}
    >
      {image ? (
        <BaseAvatar.Image
          alt=""
          className="absolute inset-0 size-full object-cover"
          decoding="async"
          draggable={false}
          height={PIXELS[size]}
          loading="lazy"
          src={image}
          width={PIXELS[size]}
        />
      ) : null}
      <BaseAvatar.Fallback>{initials(name)}</BaseAvatar.Fallback>
    </BaseAvatar.Root>
  )
}
