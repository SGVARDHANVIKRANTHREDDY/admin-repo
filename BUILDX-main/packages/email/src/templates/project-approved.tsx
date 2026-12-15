import { type BaseProps, Cta, H1, Hello, Layout, P, defaultUrls } from "../components/layout";

export type ProjectApprovedProps = BaseProps & { projectTitle: string; projectId: string };

export const subject = (p: ProjectApprovedProps) => `🎉 "${p.projectTitle}" was approved`;

export default function ProjectApprovedEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  projectTitle,
  projectId,
}: ProjectApprovedProps) {
  return (
    <Layout preview={"Your project was approved"} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>Approved! 🎉</H1>
      <Hello firstName={firstName} />
      <P>
        <strong>{projectTitle}</strong> passed review. It will appear on the public showcase as soon
        as it&apos;s published.
      </P>
      <Cta href={`${urls.app}/projects/${projectId}`}>View project</Cta>
    </Layout>
  );
}

ProjectApprovedEmail.PreviewProps = {
  projectTitle: "StudySync",
  projectId: "00000000-0000-0000-0000-000000000000",
} satisfies ProjectApprovedProps;
