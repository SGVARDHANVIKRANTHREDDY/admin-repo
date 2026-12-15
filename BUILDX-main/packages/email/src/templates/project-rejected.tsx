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

export type ProjectRejectedProps = BaseProps & {
  projectTitle: string;
  projectId: string;
  note?: string | null;
};

export const subject = (p: ProjectRejectedProps) => `An update on "${p.projectTitle}"`;

export default function ProjectRejectedEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  projectTitle,
  projectId,
  note,
}: ProjectRejectedProps) {
  return (
    <Layout preview={"Review outcome for your project"} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>Review outcome</H1>
      <Hello firstName={firstName} />
      <P>
        Thank you for submitting <strong>{projectTitle}</strong>. After review, it wasn&apos;t
        accepted for the showcase this time.
      </P>
      {note ? <Muted>Reviewer feedback: “{note}”</Muted> : null}
      <P>Keep building — you&apos;re welcome to submit a new project at any time.</P>
      <Cta href={`${urls.app}/projects/${projectId}`}>Read the feedback</Cta>
    </Layout>
  );
}

ProjectRejectedEmail.PreviewProps = {
  projectTitle: "StudySync",
  projectId: "00000000-0000-0000-0000-000000000000",
} satisfies ProjectRejectedProps;
