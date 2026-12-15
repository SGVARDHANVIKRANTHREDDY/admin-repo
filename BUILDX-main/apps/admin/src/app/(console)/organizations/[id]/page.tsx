import { OrganizationDetailPage } from '@/components/views/OrganizationDetailPage';

export default async function OrganizationDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrganizationDetailPage organizationId={id} />;
}
