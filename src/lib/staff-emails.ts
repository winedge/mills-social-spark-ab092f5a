import { telHref } from "./business-info";
import { emailLink, mailto, niceDate, niceTime, type EmailContent, type EmailRow } from "./email-template";
import { parseQuoteMessage } from "./party";

/** The emails the team gets when a form comes in. Text only: sending happens in mail.server.ts. */
export type StaffEmail = { subject: string; content: EmailContent };

type Person = { name: string; email: string; phone?: string };

const NOTE = "Sent by the website. Reply to this email to answer the guest directly.";
const REPLY_BY = "The website told them to expect a reply within one business day.";

const personRows = (p: Person): EmailRow[] => [
  { label: "Name", value: p.name },
  { label: "Email", value: p.email, href: mailto(p.email) },
  { label: "Phone", value: p.phone ?? "", href: telHref(p.phone ?? "") },
];
const personButtons = (p: Person) => [
  { label: "Reply by email", href: mailto(p.email) },
  ...(p.phone ? [{ label: `Call ${p.phone}`, href: telHref(p.phone) }] : []),
];
const count = (n: number | undefined, one: string, many = `${one}s`) => (n ? `${n} ${n === 1 ? one : many}` : "");
const list = (...parts: string[]) => parts.filter(Boolean).join(", ");

export function tableEmail(
  r: Person & { date: string; time: string; party_size: number; special_requests?: string | null },
): StaffEmail {
  const when = [niceDate(r.date) || r.date, niceTime(r.time) || r.time];
  return {
    subject: `New table request: ${r.name}`,
    content: {
      eyebrow: "Table request",
      title: `${r.name} wants a table`,
      preview: list(...when, count(r.party_size, "guest")),
      intro: `This is not confirmed yet. ${REPLY_BY}`,
      rows: [
        { label: "Date", value: when[0] },
        { label: "Time", value: when[1] },
        { label: "Guests", value: String(r.party_size) },
        ...personRows(r),
      ],
      quote: { label: "Special requests", text: r.special_requests ?? "" },
      buttons: personButtons(r),
      note: NOTE,
    },
  };
}

export function partyEmail(
  r: Person & { event_date: string; party_size: number; space: string; message?: string | null },
): StaffEmail {
  const { details, notes } = parseQuoteMessage(r.message ?? "");
  const date = niceDate(r.event_date) || r.event_date;
  return {
    subject: `New party request: ${r.name}`,
    content: {
      eyebrow: "Party request",
      title: `${r.name} wants to plan an event`,
      preview: list(date, count(r.party_size, "guest"), r.space),
      intro: `This is not confirmed yet. ${REPLY_BY}`,
      rows: [
        { label: "Date", value: date },
        { label: "Guests", value: String(r.party_size) },
        { label: "Space", value: r.space },
        ...details.map((d) =>
          d.label === "Time" ? { ...d, value: d.value.replace(/\d{2}:\d{2}/g, (t) => niceTime(t) || t) } : d,
        ),
        ...personRows(r),
      ],
      quote: { label: "Notes", text: notes },
      buttons: personButtons(r),
      note: NOTE,
    },
  };
}

const INQUIRY = {
  contact: { subject: "New contact message", eyebrow: "Contact message", title: "sent a message", guests: "Guests" },
  events: { subject: "New event inquiry", eyebrow: "Event inquiry", title: "asked about an event", guests: "Guests" },
  play: { subject: "New game floor request", eyebrow: "Game floor request", title: "wants to book the game floor", guests: "Players" },
};

export function inquiryEmail(
  p: Person & { kind: keyof typeof INQUIRY; eventDate?: string; guests?: number; subject?: string; message?: string },
): StaffEmail {
  const t = INQUIRY[p.kind];
  const date = niceDate(p.eventDate) || (p.eventDate ?? "");
  return {
    subject: `${t.subject}: ${p.name}`,
    content: {
      eyebrow: t.eyebrow,
      title: `${p.name} ${t.title}`,
      preview: list(date, count(p.guests, t.guests.slice(0, -1).toLowerCase()), p.subject ?? "") || (p.message ?? "").slice(0, 100),
      intro: p.kind === "contact" ? REPLY_BY : `This is not confirmed yet. ${REPLY_BY}`,
      rows: [
        { label: "Date", value: date },
        { label: t.guests, value: p.guests ? String(p.guests) : "" },
        { label: "Subject", value: p.subject ?? "" },
        ...personRows(p),
      ],
      quote: { label: "Message", text: p.message ?? "" },
      buttons: personButtons(p),
      note: NOTE,
    },
  };
}

export function careerEmail(a: Person & { jobTitle: string; resumeUrl: string; message?: string }): StaffEmail {
  return {
    subject: `New job application: ${a.name}`,
    content: {
      eyebrow: "Job application",
      title: `${a.name} applied for a job`,
      preview: list(a.jobTitle, a.resumeUrl ? "resume included" : "no resume"),
      // Resumes are private, so the file opens from the admin panel rather than a link.
      intro: a.resumeUrl
        ? "Their resume is in the admin panel under Job Applications."
        : "They did not add a resume.",
      rows: [{ label: "Job", value: a.jobTitle }, ...personRows(a)],
      quote: { label: "Message", text: a.message ?? "" },
      buttons: [{ label: "Open the admin panel", href: emailLink("/admin") }, ...personButtons(a)],
      note: "Sent by the website. Reply to this email to answer the applicant directly.",
    },
  };
}

export function newsletterEmail(email: string): StaffEmail {
  return {
    subject: "New email sign-up",
    content: {
      eyebrow: "Newsletter",
      title: "Someone joined the email list",
      preview: email,
      intro: "The full list is in the admin panel under Newsletter.",
      rows: [{ label: "Email", value: email, href: mailto(email) }],
      buttons: [{ label: "Open the admin panel", href: emailLink("/admin") }],
      note: "Sent by the website.",
    },
  };
}

/** Goes to the new team member themselves, not to the venue's mailboxes. */
export function teamInviteEmail(m: { name: string; teams: { name: string; role: string }[]; link: string }): StaffEmail {
  return {
    subject: "Your invitation to the Mill's team",
    content: {
      eyebrow: "Team invitation",
      title: `Welcome to the team, ${m.name}`,
      preview: "Choose a password to open the admin panel.",
      intro: "You have been added to the Mill's admin panel. Choose a password and you are in.",
      rows: m.teams.map((t) => ({ label: "Team", value: `${t.name} (${t.role})` })),
      buttons: [{ label: "Accept the invitation", href: m.link }],
      note: "This link is only for you. It works once and expires in 7 days. If you did not expect it, you can ignore this email.",
    },
  };
}
