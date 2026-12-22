import type { ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { BUSINESS } from "@/lib/business-info";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "/privacy",
      "Privacy Policy | Mill's Modern Social",
      "How Mill's Modern Social in Tempe, AZ collects, uses and protects the information you share on this website.",
    ),
  component: PrivacyPage,
});

function PrivacyPage() {
  const email = <a href="mailto:info@millsmodernsocial.com" className="text-accent underline underline-offset-4">info@millsmodernsocial.com</a>;
  return (
    <div className="bg-background text-foreground font-body min-h-screen">
      <SiteHeader showTicker={false} />
      <main className="mx-auto max-w-3xl px-6 py-16 md:py-24">
        <h1 className="font-display text-5xl uppercase md:text-7xl">Privacy Policy</h1>
        <p className="mt-4 text-muted-foreground">
          This policy explains what {BUSINESS.name}, {BUSINESS.address}, collects through this website, why, and the
          choices you have.
        </p>

        <Section title="What we collect">
          <List
            items={[
              "Table, party, event and game floor requests: your name, email, phone number, date, number of guests and anything you add, such as your company, budget or special requests.",
              "Contact messages: your name, email, phone number if you give it, and your message.",
              "Job applications: your name, email, phone number, message and resume.",
              "Email sign-up: your email address.",
              "Guest Wi-Fi: the details listed on the Wi-Fi sign-in page.",
              "Site visits: the page viewed, the page that sent you here, your browser type and a random visit number.",
            ]}
          />
        </Section>

        <Section title="How we use it">
          <p>
            We use your details to answer your request, plan your visit or event, review job applications, send news if
            you signed up, and keep the website working and useful. We do not sell your contact details.
          </p>
        </Section>

        <Section title="Cookies, Google and Facebook">
          <p>
            If you choose Accept in the cookie notice, we use Google Analytics and the Facebook (Meta) Pixel to see how
            the site is used and how our ads perform. They receive details such as the pages you visit, and that a form
            was sent or a phone number was tapped. We do not send them what you type into our forms. If you choose
            Decline, they do not load. To change your choice, clear this site's data in your browser.
          </p>
          <p>
            Maps come from Google and videos come from YouTube. Those companies may collect information when a page
            with a map or video loads, or when you play a video.
          </p>
        </Section>

        <Section title="Who we share it with">
          <p>
            We share information only with companies that run services for us, such as website hosting, the database that
            stores requests, and email, and when the law requires it.
          </p>
        </Section>

        <Section title="How long we keep it">
          <p>
            We keep requests, messages and applications for as long as we need them to serve you and run the business.
            You can ask us to delete yours sooner.
          </p>
        </Section>

        <Section title="Your choices">
          <p>
            Email us at {email} to see, correct or delete your information, or to stop receiving our emails.
          </p>
        </Section>

        <Section title="Children">
          <p>This website is not meant for children under 13, and we do not knowingly collect their information.</p>
        </Section>

        <Section title="Contact">
          <p>
            {BUSINESS.name}, {BUSINESS.address}. Phone{" "}
            <a href={`tel:${BUSINESS.phoneTel}`} className="text-accent underline underline-offset-4">{BUSINESS.phone}</a>, email {email}.
          </p>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-display text-3xl uppercase">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-foreground/80">{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {items.map((i) => <li key={i}>{i}</li>)}
    </ul>
  );
}
