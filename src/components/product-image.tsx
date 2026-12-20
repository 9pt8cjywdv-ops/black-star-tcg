import Image from "next/image";

type Props = { src: string | null; alt: string; sizes: string; priority?: boolean; className?: string };

/** Product photo that fills a square box. Local photos are optimised; uploaded ones load as-is. */
export function ProductImage({ src, alt, sizes, priority = false, className = "" }: Props) {
  if (!src) {
    return (
      <div className={`flex h-full w-full items-center justify-center text-sm text-muted ${className}`}>No photo yet</div>
    );
  }
  if (src.startsWith("/")) {
    return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} quality={90} className={`object-contain ${className}`} />;
  }
  // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded photos from any host
  return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} className={`h-full w-full object-contain ${className}`} />;
}
