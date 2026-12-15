import { type BaseProps, Cta, H1, Hello, Layout, P, defaultUrls } from "../components/layout";

export type ProjectSubmittedProps = BaseProps & { projectTitle: string; projectId: string };

export const subject = (p: ProjectSubmittedProps) => `"${p.projectTitle}" was submitted for review`;

export default function ProjectSubmittedEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  projectTitle,
  projectId,
}: ProjectSubmittedProps) {
  return (
    <Layout preview={"We received your submission"} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>Submission received</H1>
      <Hello firstName={firstName} />
      <P>
        <strong>{projectTitle}</strong> is in the review queue. Most projects are reviewed within 72
        hours — we&apos;ll email you at every step.
      </P>
      <Cta href={`${urls.app}/projects/${projectId}`}>Track status</Cta>
    </Layout>
  );
}

ProjectSubmittedEmail.PreviewProps = {
  firstName: "Kavya",
  projectTitle: "StudySync",
  projectId: "00000000-0000-0000-0000-000000000000",
} satisfies ProjectSubmittedProps;
