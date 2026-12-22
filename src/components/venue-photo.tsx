/** A venue photo from /public/venue: phones get the 800px file, large screens the 1600px one. */
export function VenuePhoto({
  name,
  alt,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  className,
  eager = false,
}: {
  name: string;
  alt: string;
  sizes?: string;
  className?: string;
  eager?: boolean;
}) {
  return (
    <img
      src={`/venue/${name}.webp`}
      srcSet={`/venue/${name}-800.webp 800w, /venue/${name}.webp 1600w`}
      sizes={sizes}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={className}
    />
  );
}
