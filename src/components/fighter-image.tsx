import { useState } from "react";
import type { UfcFighter } from "@/lib/ufc.functions";

/** Fighter cut-out that tries each photo source in turn and falls back to the fighter's initial. */
export function FighterImage({
  fighter,
  className,
  fallbackClassName,
}: {
  fighter: UfcFighter | null;
  className?: string;
  fallbackClassName?: string;
}) {
  const sources = [fighter?.imageUrl, fighter?.ufcFallbackUrl, fighter?.ufcAltUrl, fighter?.ufcThirdUrl].filter(
    (url, i, all): url is string => !!url && all.indexOf(url) === i,
  );
  const [index, setIndex] = useState(0);
  const src = sources[index];
  if (!src) {
    return <div className={fallbackClassName}>{fighter?.name?.charAt(0) ?? "?"}</div>;
  }
  return (
    <img
      key={src}
      src={src}
      alt={fighter?.name ?? "Fighter"}
      className={className}
      onError={() => setIndex((i) => i + 1)}
    />
  );
}
