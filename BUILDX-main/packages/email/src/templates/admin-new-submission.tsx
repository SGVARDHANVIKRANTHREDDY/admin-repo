import { type BaseProps, Cta, H1, Layout, P, defaultUrls } from "../components/layout";

export type AdminNewSubmissionProps = BaseProps & { projectTitle: string; projectId: string };

export const subject = (p: AdminNewSubmissionProps) => `New submission: ${p.projectTitle}`;

export default function AdminNewSubmissionEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  projectTitle,
  projectId,
}: AdminNewSubmissionProps) {
  return (
    <Layout preview={"A project is waiting for review"} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>New project submission</H1>
      <P>
        <strong>{projectTitle}</strong> was submitted and is waiting for review. The SLA clock (72h)
        has started.
      </P>
      <Cta href={`${urls.admin}/approvals/${projectId}`}>Review now</Cta>
    </Layout>
  );
}

AdminNewSubmissionEmail.PreviewProps = {
  projectTitle: "StudySync",
  projectId: "00000000-0000-0000-0000-000000000000",
} satisfies AdminNewSubmissionProps;
