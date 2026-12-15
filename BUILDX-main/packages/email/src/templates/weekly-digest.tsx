import { Link } from "@react-email/components";
import { type BaseProps, Cta, H1, Hello, Layout, P, defaultUrls } from "../components/layout";

export type WeeklyDigestProps = BaseProps & {
  items?: { title: string; href?: string | null }[] | null;
};

export const subject = (p: WeeklyDigestProps) => "Your BuildX digest";

export default function WeeklyDigestEmail({
  urls = defaultUrls,
  firstName,
  unsubscribeUrl,
  items,
}: WeeklyDigestProps) {
  return (
    <Layout preview={"Here's what happened on BuildX"} urls={urls} unsubscribeUrl={unsubscribeUrl}>
      <H1>Your BuildX digest</H1>
      <Hello firstName={firstName} />
      {(items ?? []).map((item, i) => (
        <P key={i}>
          •{" "}
          {item.href ? (
            <Link href={`${urls.app}${item.href}`} style={{ color: "#16234a" }}>
              {item.title}
            </Link>
          ) : (
            item.title
          )}
        </P>
      ))}
      <Cta href={`${urls.app}/notifications`}>Open notifications</Cta>
    </Layout>
  );
}

WeeklyDigestEmail.PreviewProps = {
  items: [
    { title: "StudySync needs changes", href: "/projects/1" },
    { title: "New event: Demo Day", href: "/events" },
  ],
} satisfies WeeklyDigestProps;
