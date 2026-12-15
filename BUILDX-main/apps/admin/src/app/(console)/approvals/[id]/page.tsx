import { ProjectDetailPage } from "@/components/views/ProjectDetailPage";

export default async function ApprovalDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectDetailPage projectId={id} />;
}
