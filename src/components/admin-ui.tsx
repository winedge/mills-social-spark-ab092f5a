import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useBlocker } from "@tanstack/react-router";
import { Loader2, Save, Search, X } from "lucide-react";
import { atLeast, type Level } from "@/lib/team-access";

/* What the signed-in person may do on the open admin page. The database enforces the same; this only hides buttons. */

const Can = createContext({ canEdit: false, canDelete: false });
export const useCan = () => useContext(Can);
export function AccessLevel({ level, children }: { level: Level; children: React.ReactNode }) {
  return <Can.Provider value={{ canEdit: atLeast(level, "edit"), canDelete: atLeast(level, "full") }}>{children}</Can.Provider>;
}
export function EditOnly({ children }: { children: React.ReactNode }) {
  return useCan().canEdit ? <>{children}</> : null;
}
export function DeleteOnly({ children }: { children: React.ReactNode }) {
  return useCan().canDelete ? <>{children}</> : null;
}

/* Shared parts of the admin pages. */

export function FilterBar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-end gap-3 border border-border bg-surface/40 p-4">{children}</div>;
}
export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative flex-1 min-w-[200px]">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full bg-background border border-border h-10 pl-9 pr-3 text-sm focus:border-accent outline-none" />
    </div>
  );
}
export function Select({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; label?: string; options: { value: string; label: string }[] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}
      className="bg-background border border-border h-10 px-3 text-sm focus:border-accent outline-none">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
export function DateInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="text-xs">
      <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{label}</span>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)}
        className="bg-background border border-border h-10 px-3 text-sm focus:border-accent outline-none" />
    </label>
  );
}
export function Input({ label, ...rest }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block">
      <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5">{label}</span>
      <input {...rest} className="w-full bg-background border border-border h-10 px-3 text-sm focus:border-accent outline-none" />
    </label>
  );
}
export function Textarea({ label, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block">
      <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5">{label}</span>
      <textarea rows={3} {...rest} className="w-full bg-background border border-border px-3 py-2 text-sm focus:border-accent outline-none resize-none" />
    </label>
  );
}
export function SelectField({ label, options, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: { value: string; label: string }[] }) {
  return (
    <label className="block">
      <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5">{label}</span>
      <select {...rest} className="w-full bg-background border border-border h-10 px-3 text-sm focus:border-accent outline-none">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
/** An edit button, or with `danger` a delete button. Shown only to people whose role allows it. */
export function IconBtn({ children, onClick, label, danger, disabled }: { children: React.ReactNode; onClick: () => void; label: string; danger?: boolean; disabled?: boolean }) {
  const { canEdit, canDelete } = useCan();
  if (!(danger ? canDelete : canEdit)) return null;
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} disabled={disabled}
      className={`inline-flex items-center justify-center size-8 border border-border ml-1 disabled:opacity-40 disabled:pointer-events-none ${danger ? "hover:border-red-500 hover:text-red-500" : "hover:border-accent hover:text-accent"}`}>
      {children}
    </button>
  );
}
export function ToggleActive({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  const { canEdit } = useCan();
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={!canEdit} onClick={() => onChange(!checked)}
      className={`relative w-10 h-5 rounded-full transition disabled:opacity-50 ${checked ? "bg-accent" : "bg-muted"}`}>
      <span className={`absolute top-0.5 size-4 rounded-full bg-white transition ${checked ? "left-5" : "left-0.5"}`} />
    </button>
  );
}
export function SubTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`px-3 sm:px-4 py-3 text-xs sm:text-sm whitespace-nowrap font-bold uppercase tracking-wide sm:tracking-widest border-b-2 -mb-px transition ${active ? "border-accent text-accent" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{label}</button>
  );
}
const LEAVE = "Close without saving? Your changes will be lost.";

/** Asks before unsaved changes are lost by opening another page, going back, or closing the tab. */
export function useUnsaved(dirty: boolean) {
  useBlocker({ shouldBlockFn: () => dirty && !confirm(LEAVE), enableBeforeUnload: () => dirty, disabled: !dirty });
}

/** Closes the window around a form, but asks first when something was changed. */
const CloseModal = createContext<(() => void) | null>(null);

export function Modal({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  const [dirty, setDirty] = useState(false);
  useUnsaved(dirty);
  const close = useCallback(() => { if (!dirty || confirm(LEAVE)) onClose(); }, [dirty, onClose]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-md" onClick={close} />
      <div role="dialog" aria-modal="true" aria-label={title} className={`relative w-full ${wide ? "max-w-2xl" : "max-w-lg"} bg-surface border border-border max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-surface z-10">
          <h3 className="font-display text-xl uppercase">{title}</h3>
          <button type="button" onClick={close} aria-label="Close" className="size-8 grid place-items-center border border-border hover:border-accent"><X className="size-4" /></button>
        </div>
        <div className="p-5" onChange={() => setDirty(true)}><CloseModal.Provider value={close}>{children}</CloseModal.Provider></div>
      </div>
    </div>
  );
}
export function SaveBar({ busy, onCancel, label = "Save" }: { busy: boolean; onCancel: () => void; label?: string }) {
  const close = useContext(CloseModal);
  return (
    <div className="flex gap-3 pt-2">
      <button type="button" onClick={close ?? onCancel} className="px-5 h-10 border border-border text-xs font-bold uppercase tracking-widest hover:border-accent">Cancel</button>
      <button disabled={busy} className="ml-auto inline-flex items-center gap-2 px-5 h-10 bg-accent text-primary-foreground text-xs font-bold uppercase tracking-widest disabled:opacity-60">
        <Save className="size-3.5" /> {busy ? "Saving…" : label}
      </button>
    </div>
  );
}
export function Th({ children, align }: { children: React.ReactNode; align?: "right" }) {
  return (
    <th className={`px-4 py-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground ${align === "right" ? "text-right" : "text-left"}`}>
      {children}
    </th>
  );
}
export function LoaderBlock() {
  return <div className="grid place-items-center py-20"><Loader2 className="size-8 animate-spin text-accent" /></div>;
}
export function Empty({ label }: { label: string }) {
  return <div className="border border-dashed border-border p-16 text-center">
    <p className="font-mono text-xs text-muted-foreground uppercase tracking-widest">{label}</p></div>;
}
