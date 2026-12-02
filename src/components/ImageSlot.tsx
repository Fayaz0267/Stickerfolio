import { useState } from "react";

type Props = {
  src?: string;
  alt: string;
  label?: string;
  accent?: string;
  className?: string;
  /** Extra classes only for the placeholder tile, e.g. to give it an aspect ratio. */
  placeholderClassName?: string;
};

export default function ImageSlot({
  src,
  alt,
  label = "image coming soon",
  accent = "#ff5a1f",
  className = "",
  placeholderClassName = "",
}: Props) {
  const [failedSrc, setFailedSrc] = useState<string | undefined>();
  const missing = !src || failedSrc === src;

  if (missing) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center overflow-hidden border-2 border-ink ${className} ${placeholderClassName}`}
        style={{
          backgroundColor: `color-mix(in srgb, ${accent} 20%, #f4efe6)`,
          backgroundImage:
            "repeating-linear-gradient(135deg, transparent 0 14px, rgba(20,17,15,0.12) 14px 16px)",
        }}
      >
        <span className="border-2 border-ink bg-paper px-3 py-1 font-mono text-xs uppercase tracking-widest">
          {label}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      draggable={false}
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}