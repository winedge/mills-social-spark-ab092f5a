import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";
import { GripVertical } from "lucide-react";
import { usePanel } from "@/components/admin-data";

/**
 * Drag to reorder with mouse, finger or the arrow keys. Put `box` on the element around the entries and
 * `data-sort={id}` on each entry, show them in the order of `shown`, and spread `handle(id, name)` on a DragHandle.
 */
export function useReorder<E extends HTMLElement>(ids: string[], save: (ids: string[]) => Promise<boolean>, layout: "list" | "grid" = "list") {
  const { held } = usePanel();
  const box = useRef<E>(null);
  const [order, setOrder] = useState<string[] | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const keys = useRef<{ timer: ReturnType<typeof setTimeout>; send: () => void } | null>(null);
  const known = ids.join();
  // After saving, the list loads again with the new order. Until then the moved entries stay where they were put.
  useEffect(() => { if (!held.current) setOrder(null); }, [known, held]);
  useEffect(() => () => { keys.current?.send(); }, []);
  const shown = order && order.length === ids.length && order.every((id) => ids.includes(id)) ? order : ids;

  const finish = async (next: string[]) => {
    held.current = false;
    if (next.join() === known || !(await save(next))) setOrder(null);
  };

  const drag = (id: string) => (e: ReactPointerEvent<HTMLElement>) => {
    const area = box.current;
    if (e.button !== 0 || !area) return;
    e.preventDefault();
    // The list itself follows the pointer, because the entry moves around in the page while it is dragged.
    area.setPointerCapture(e.pointerId);
    held.current = true;
    setDragging(id);
    let now = shown, x = e.clientX, y = e.clientY, frame = 0;

    const place = () => {
      const others = now.filter((o) => o !== id);
      const spots = others.map((o) => area.querySelector(`[data-sort="${o}"]`)!.getBoundingClientRect());
      let at: number;
      if (layout === "list") at = spots.filter((r) => r.top + r.height / 2 < y).length;
      else {
        const over = spots.findIndex((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
        if (over < 0) return;
        at = now.indexOf(others[over]);
      }
      const next = [...others.slice(0, at), id, ...others.slice(at)];
      if (next.join() === now.join()) return;
      now = next;
      flushSync(() => setOrder(next));
    };
    const roll = () => {
      const step = y < 110 ? -10 : y > window.innerHeight - 70 ? 10 : 0;
      if (step) { window.scrollBy(0, step); place(); }
      frame = requestAnimationFrame(roll);
    };
    const move = (m: PointerEvent) => { x = m.clientX; y = m.clientY; place(); };
    const end = (keep: boolean) => {
      cancelAnimationFrame(frame);
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerup", drop);
      area.removeEventListener("pointercancel", stop);
      window.removeEventListener("keydown", escape);
      setDragging(null);
      void finish(keep ? now : ids);
    };
    const drop = () => end(true);
    const stop = () => end(false);
    const escape = (k: globalThis.KeyboardEvent) => { if (k.key === "Escape") end(false); };
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerup", drop);
    area.addEventListener("pointercancel", stop);
    window.addEventListener("keydown", escape);
    frame = requestAnimationFrame(roll);
  };

  const step = (id: string) => (e: KeyboardEvent) => {
    const by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
    const at = shown.indexOf(id) + (by ?? 0);
    if (!by || at < 0 || at >= shown.length) return;
    e.preventDefault();
    const next = shown.filter((o) => o !== id);
    next.splice(at, 0, id);
    held.current = true;
    setOrder(next);
    // Saved once, when the last key press is a moment ago.
    if (keys.current) clearTimeout(keys.current.timer);
    const send = () => { clearTimeout(keys.current?.timer); keys.current = null; void finish(next); };
    keys.current = { timer: setTimeout(send, 700), send };
  };

  const handle = (id: string, name: string) => ({ name, onPointerDown: drag(id), onKeyDown: step(id) });
  return { box, shown, dragging, handle };
}

export function DragHandle({ name, className = "", ...events }: { name: string; className?: string; onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void; onKeyDown: (e: KeyboardEvent) => void }) {
  return (
    <button type="button" aria-label={`Move ${name}`} title="Drag to move, or use the arrow keys" {...events}
      className={`grid size-8 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground hover:text-accent active:cursor-grabbing ${className}`}>
      <GripVertical className="size-4" />
    </button>
  );
}
