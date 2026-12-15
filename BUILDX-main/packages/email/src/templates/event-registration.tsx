import { type BaseProps, Cta, H1, Hello, Layout, P, defaultUrls } from "../components/layout";

export type EventRegistrationProps = BaseProps & {
  eventTitle: string;
  startsAt: string;
  venue?: string | null;
  ticketCode: string;
};

export const subject = (p: EventRegistrationProps) => `You're registered for ${p.eventTitle}`;

export default function EventRegistrationEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  eventTitle,
  startsAt,
  venue,
  ticketCode,
}: EventRegistrationProps) {
  return (
    <Layout preview={`See you at ${eventTitle}`} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>You&apos;re in!</H1>
      <Hello firstName={firstName} />
      <P>
        You&apos;re registered for <strong>{eventTitle}</strong> on{" "}
        {new Date(startsAt).toLocaleString("en-IN", {
          dateStyle: "full",
          timeStyle: "short",
          timeZone: "Asia/Kolkata",
        })}
        {venue ? ` at ${venue}` : ""}.
      </P>
      <Cta href={`${urls.app}/events?ticket=${ticketCode}`}>Show my QR ticket</Cta>
    </Layout>
  );
}

EventRegistrationEmail.PreviewProps = {
  eventTitle: "Build with AI",
  startsAt: new Date().toISOString(),
  venue: "CSE Seminar Hall",
  ticketCode: "abc123",
} satisfies EventRegistrationProps;
