import { type BaseProps, H1, Hello, Layout, Muted, defaultUrls } from "../components/layout";

export type SupportTicketReplyProps = BaseProps & { ticketNumber: number; replyHtml: string };

export const subject = (p: SupportTicketReplyProps) => `Re: support request #${p.ticketNumber}`;

export default function SupportTicketReplyEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  ticketNumber,
  replyHtml,
}: SupportTicketReplyProps) {
  return (
    <Layout
      preview={`Update on ticket #${ticketNumber}`}
      urls={urls}
      unsubscribeUrl={unsubscribeUrl}
    >
      <H1>Update on your request #{ticketNumber}</H1>
      <Hello firstName={firstName} />
      <div dangerouslySetInnerHTML={{ __html: replyHtml }} />
      <Muted>Reply to this email to continue the conversation.</Muted>
    </Layout>
  );
}

SupportTicketReplyEmail.PreviewProps = {
  ticketNumber: 42,
  replyHtml: "<p>We fixed the upload issue — please try again.</p>",
} satisfies SupportTicketReplyProps;
