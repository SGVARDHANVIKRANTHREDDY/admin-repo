import { Text } from "@react-email/components";
import { type BaseProps, H1, Layout, Muted, P, defaultUrls } from "../components/layout";

export type VerifyEmailProps = BaseProps & { code: string };

export const subject = (p: VerifyEmailProps) => `${p.code} is your BuildX sign-in code`;

export default function VerifyEmailEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  code,
}: VerifyEmailProps) {
  return (
    <Layout preview={`Your code is ${code}`} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>Your sign-in code</H1>
      <P>Enter this code to sign in to BuildX. It expires in 10 minutes.</P>
      <Text
        style={{
          fontSize: 32,
          fontWeight: 700,
          letterSpacing: "0.3em",
          margin: "8px 0 20px",
          color: "#16234a",
        }}
      >
        {code}
      </Text>
      <Muted>If you didn&apos;t try to sign in, you can ignore this email.</Muted>
    </Layout>
  );
}

VerifyEmailEmail.PreviewProps = { code: "482913" } satisfies VerifyEmailProps;
