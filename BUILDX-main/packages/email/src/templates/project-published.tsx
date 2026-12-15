import { type BaseProps, Cta, H1, Hello, Layout, P, defaultUrls } from "../components/layout";

export type ProjectPublishedProps = BaseProps & { projectTitle: string; projectSlug: string };

export const subject = (p: ProjectPublishedProps) => `"${p.projectTitle}" is live on BuildX`;

export default function ProjectPublishedEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  projectTitle,
  projectSlug,
}: ProjectPublishedProps) {
  return (
    <Layout preview={"Your project is now public"} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>Your project is live</H1>
      <Hello firstName={firstName} />
      <P>
        <strong>{projectTitle}</strong> is now on the BuildX showcase. Share it with recruiters,
        friends and family.
      </P>
      <Cta href={`${urls.site}/projects/${projectSlug}`}>See it on BuildX</Cta>
    </Layout>
  );
}

ProjectPublishedEmail.PreviewProps = {
  projectTitle: "StudySync",
  projectSlug: "studysync",
} satisfies ProjectPublishedProps;
