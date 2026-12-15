import { type BaseProps, Cta, H1, Hello, Layout, P, defaultUrls } from "../components/layout";

export type EventReminderProps = BaseProps & {
  eventTitle: string;
  startsAt: string;
  venue?: string | null;
};

export const subject = (p: EventReminderProps) => `Starting soon: ${p.eventTitle}`;

export default function EventReminderEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  eventTitle,
  startsAt,
  venue,
}: EventReminderProps) {
  return (
    <Layout preview={`${eventTitle} starts soon`} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>{eventTitle} starts soon</H1>
      <Hello firstName={firstName} />
      <P>
        Reminder: {eventTitle} begins{" "}
        {new Date(startsAt).toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Asia/Kolkata",
        })}
        {venue ? ` at ${venue}` : ""}. Bring your QR ticket for check-in.
      </P>
      <Cta href={`${urls.app}/events`}>Open my tickets</Cta>
    </Layout>
  );
}

EventReminderEmail.PreviewProps = {
  eventTitle: "Demo Day",
  startsAt: new Date().toISOString(),
  venue: "Convention Centre",
} satisfies EventReminderProps;
