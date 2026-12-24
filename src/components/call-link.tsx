import { BUSINESS, telHref } from "@/lib/business-info";

const linkStyle = "whitespace-nowrap text-accent underline underline-offset-4";

/** The venue's phone number as a tap-to-call link. */
export function CallLink({ phone = BUSINESS.phone, className = linkStyle }: { phone?: string; className?: string }) {
  return <a href={telHref(phone)} className={className}>{phone}</a>;
}

/** Text in which the venue's phone number, if it appears, can be tapped to call. */
export function TextWithCallLink({ text }: { text: string }) {
  return text.split(BUSINESS.phone).map((part, i) => (
    <span key={i}>
      {i > 0 && <CallLink />}
      {part}
    </span>
  ));
}
