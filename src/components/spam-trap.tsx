import { TRAP_FIELD } from "@/lib/spam-check";

/** A field people never see. Bots fill in every field they find, which gives them away. */
export function SpamTrap() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
      <label>
        Leave this empty
        <input type="text" name={TRAP_FIELD} tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
