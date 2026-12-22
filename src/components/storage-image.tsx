import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const PUBLIC_MARKER = "/storage/v1/object/public/";
const PROTOCOL = "storage://";

/** Turns a private-bucket URL/path into a temporary signed URL. */
function toText(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const v = value as { src?: unknown; url?: unknown; default?: unknown };
    const inner = v.src ?? v.url ?? v.default;
    return typeof inner === "string" ? inner : null;
  }
  return String(value);
}

export function useStorageUrl(input: unknown, imageWidth?: number) {
  const src = toText(input);
  const [url, setUrl] = useState<string | null>(src && src.startsWith(PROTOCOL) ? null : src ?? null);

  useEffect(() => {
    let cancelled = false;
    const raw = (src ?? "").trim();
    if (!raw) {
      setUrl(null);
      return;
    }

    let bucket: string | null = null;
    let path: string | null = null;

    if (raw.startsWith(PROTOCOL)) {
      const rest = raw.slice(PROTOCOL.length);
      const slash = rest.indexOf("/");
      if (slash > 0) {
        bucket = rest.slice(0, slash);
        path = rest.slice(slash + 1);
      }
    } else {
      const idx = raw.indexOf(PUBLIC_MARKER);
      if (idx >= 0) {
        const rest = raw.slice(idx + PUBLIC_MARKER.length);
        const slash = rest.indexOf("/");
        if (slash > 0) {
          bucket = rest.slice(0, slash);
          path = decodeURIComponent(rest.slice(slash + 1).split("?")[0]);
        }
      }
    }

    if (!bucket || !path) {
      setUrl(raw);
      return;
    }

    supabase.storage
      .from(bucket)
      .createSignedUrl(
        path,
        60 * 60 * 24,
        // Uploads are often 2 MB+; storage returns a small WebP copy instead.
        imageWidth && /\.(png|jpe?g|webp)$/i.test(path)
          ? { transform: { width: imageWidth, quality: 75, resize: "contain" } }
          : undefined,
      )
      .then(({ data }) => {
        if (!cancelled) setUrl(data?.signedUrl ?? raw);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [src, imageWidth]);

  return url;
}

type Props = React.ImgHTMLAttributes<HTMLImageElement> & {
  src?: unknown;
  /** Width in pixels to request for uploaded images. */
  imageWidth?: number;
};

export function StorageImage({ src, imageWidth = 800, ...rest }: Props) {
  const resolved = useStorageUrl(src, imageWidth);
  if (!resolved) return null;
  return <img {...rest} src={resolved} />;
}
