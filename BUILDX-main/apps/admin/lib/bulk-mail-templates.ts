import {
  deleteBulkMailColumnTemplateSupabase,
  listBulkMailColumnTemplatesSupabase,
  saveBulkMailColumnTemplateSupabase,
} from '@/lib/actions/supabase-imports-batches';
import type {
  BulkMailColumnConfigField,
  BulkMailColumnTemplate,
  UserAccount,
} from '@/types/buildx';

export async function listBulkMailColumnTemplates(): Promise<BulkMailColumnTemplate[]> {
  return listBulkMailColumnTemplatesSupabase();
}

export async function saveBulkMailColumnTemplate(
  input: {
    id?: string;
    name: string;
    description?: string;
    columns: BulkMailColumnConfigField[];
  },
  actor: UserAccount,
): Promise<BulkMailColumnTemplate> {
  return saveBulkMailColumnTemplateSupabase(input, actor);
}

export async function deleteBulkMailColumnTemplate(id: string): Promise<boolean> {
  return deleteBulkMailColumnTemplateSupabase(id);
}
