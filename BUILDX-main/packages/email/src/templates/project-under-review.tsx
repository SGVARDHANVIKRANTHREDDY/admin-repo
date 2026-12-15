import { type BaseProps, Cta, H1, Hello, Layout, P, defaultUrls } from "../components/layout";

export type ProjectUnderReviewProps = BaseProps & { projectTitle: string; projectId: string };

export const subject = (p: ProjectUnderReviewProps) => `"${p.projectTitle}" is under review`;

export default function ProjectUnderReviewEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  projectTitle,
  projectId,
}: ProjectUnderReviewProps) {
  return (
    <Layout
      preview={"A reviewer picked up your project"}
      urls={urls}
      unsubscribeUrl={unsubscribeUrl}
    >
      <H1>Your project is under review</H1>
      <Hello firstName={firstName} />
      <P>
        A reviewer has started reviewing <strong>{projectTitle}</strong>.
      </P>
      <Cta href={`${urls.app}/projects/${projectId}`}>View project</Cta>
    </Layout>
  );
}

ProjectUnderReviewEmail.PreviewProps = {
  projectTitle: "StudySync",
  projectId: "00000000-0000-0000-0000-000000000000",
} satisfies ProjectUnderReviewProps;
