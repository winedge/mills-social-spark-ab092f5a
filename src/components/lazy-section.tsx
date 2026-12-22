import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Holds back a section, with its code, data and pictures, until the visitor
 * scrolls near it. The placeholder keeps the page from jumping.
 */
export function LazySection({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref}>
      {near ? (
        <SectionBoundary>
          <Suspense fallback={fallback}>{children}</Suspense>
        </SectionBoundary>
      ) : (
        fallback
      )}
    </div>
  );
}

/** If one section can't load (a dropped connection, say), the rest of the page stays up. */
class SectionBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("Section failed to load:", error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <p className="px-6 py-16 text-center text-muted-foreground">This section couldn't load. Refresh the page to try again.</p>;
  }
}
