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

export type TeamInviteProps = BaseProps & {
  inviterName: string;
  teamName: string;
  projectTitle?: string | null;
  token: string;
};

export const subject = (p: TeamInviteProps) =>
  `${p.inviterName} invited you to join ${p.teamName} on BuildX`;

export default function TeamInviteEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  inviterName,
  teamName,
  projectTitle,
  token,
}: TeamInviteProps) {
  return (
    <Layout preview={`Join ${teamName} on BuildX`} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>You&apos;re invited to {teamName}</H1>
      <Hello firstName={firstName} />
      <P>
        {inviterName} invited you to join <strong>{teamName}</strong>
        {projectTitle ? (
          <>
            {" "}
            to build <strong>{projectTitle}</strong>
          </>
        ) : null}{" "}
        on BuildX.
      </P>
      <Cta href={`${urls.app}/invites/${token}`}>View invite</Cta>
      <Muted>Sign in with your college email to accept. This invite expires in 7 days.</Muted>
    </Layout>
  );
}

TeamInviteEmail.PreviewProps = {
  inviterName: "Arjun Kumar",
  teamName: "Team CampusConnect",
  projectTitle: "CampusConnect",
  token: "demo-token",
} satisfies TeamInviteProps;
