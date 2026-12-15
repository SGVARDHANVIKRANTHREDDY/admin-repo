import { type BaseProps, Cta, H1, Hello, Layout, P, defaultUrls } from "../components/layout";

export type WelcomeProps = BaseProps;

export const subject = (p: WelcomeProps) => "Welcome to BuildX 👋";

export default function WelcomeEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
}: WelcomeProps) {
  return (
    <Layout preview={"Your BuildX account is ready"} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>Welcome to BuildX</H1>
      <Hello firstName={firstName} />
      <P>
        BuildX is where SVCE students showcase what they build. Finish your profile, start a project
        solo or with your team, and submit it for review when you&apos;re ready.
      </P>
      <Cta href={`${urls.app}/onboarding`}>Complete your profile</Cta>
    </Layout>
  );
}

WelcomeEmail.PreviewProps = { firstName: "Kavya" } satisfies WelcomeProps;
