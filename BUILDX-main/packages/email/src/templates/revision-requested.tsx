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

export type RevisionRequestedProps = BaseProps & {
  projectTitle: string;
  projectId: string;
  note?: string | null;
};

export const subject = (p: RevisionRequestedProps) => `Changes requested on "${p.projectTitle}"`;

export default function RevisionRequestedEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  projectTitle,
  projectId,
  note,
}: RevisionRequestedProps) {
  return (
    <Layout
      preview={"Your reviewer asked for a few changes"}
      urls={urls}
      unsubscribeUrl={unsubscribeUrl}
    >
      <H1>A few changes requested</H1>
      <Hello firstName={firstName} />
      <P>
        Your reviewer asked for changes to <strong>{projectTitle}</strong> before it can be
        approved.
      </P>
      {note ? <Muted>“{note}”</Muted> : null}
      <Cta href={`${urls.app}/projects/${projectId}`}>See required changes</Cta>
    </Layout>
  );
}

RevisionRequestedEmail.PreviewProps = {
  projectTitle: "StudySync",
  projectId: "00000000-0000-0000-0000-000000000000",
  note: "Please add a demo video.",
} satisfies RevisionRequestedProps;
