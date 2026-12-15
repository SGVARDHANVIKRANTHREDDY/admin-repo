import {
  type BaseProps,
  Cta,
  H1,
  Hello,
  Layout,
  Muted,
  P,
  defaultUrls,
} from "../components/layout";

export type CertificateIssuedProps = BaseProps & {
  certificateTitle: string;
  code: string;
  downloadUrl: string;
};

export const subject = (p: CertificateIssuedProps) => `Your certificate: ${p.certificateTitle}`;

export default function CertificateIssuedEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  certificateTitle,
  code,
  downloadUrl,
}: CertificateIssuedProps) {
  return (
    <Layout
      preview={"Your certificate is ready to download"}
      urls={urls}
      unsubscribeUrl={unsubscribeUrl}
    >
      <H1>Your certificate is ready</H1>
      <Hello firstName={firstName} />
      <P>
        Congratulations! Your certificate for <strong>{certificateTitle}</strong> has been issued.
      </P>
      <Cta href={downloadUrl}>Download certificate</Cta>
      <Muted>
        Anyone can verify it at {urls.site}/verify/{code} (certificate ID {code}). Add it to
        LinkedIn from your BuildX portal.
      </Muted>
    </Layout>
  );
}

CertificateIssuedEmail.PreviewProps = {
  certificateTitle: "Participant — BuildX Hackathon 2026",
  code: "BX-2026-7K3QF9",
  downloadUrl: "https://app.buildxsvce.me/certificates",
} satisfies CertificateIssuedProps;
