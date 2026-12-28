import Image from "next/image";
import { ImageOff } from "lucide-react";

/** Signed and blob URLs are served as-is so private photos never enter the shared image cache. */
export function Photo({
  src,
  alt,
  className = "",
  fit = "cover",
  preload = false,
}: {
  src: string | null;
  alt: string;
  className?: string;
  fit?: "cover" | "contain";
  preload?: boolean;
}) {
  return (
    <div className={`relative overflow-hidden bg-raised ${className}`}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          preload={preload}
          draggable={false}
          className={fit === "cover" ? "object-cover" : "object-contain"}
        />
      ) : (
        <div role="img" aria-label={`${alt} unavailable`} className="flex h-full items-center justify-center text-muted">
          <ImageOff className="size-6" />
        </div>
      )}
    </div>
  );
}
