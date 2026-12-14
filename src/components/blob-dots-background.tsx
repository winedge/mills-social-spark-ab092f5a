/*
 * From Uiverse.io by SelfMadeSystem - https://uiverse.io/SelfMadeSystem/jolly-puma-29
 * MIT License, Copyright (c) SelfMadeSystem (SelfMadeSystem), SelfMadeSystem (SelfMadeSystem)
 */
import "./blob-dots-background.css";

/** Decorative animated background. Place inside a `relative isolate` parent, behind the content. */
export function BlobDotsBackground({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`blob-dots-bg ${className}`.trim()} />;
}
