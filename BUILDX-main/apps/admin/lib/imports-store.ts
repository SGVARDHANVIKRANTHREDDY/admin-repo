import {
  createImportMappingPresetSupabase,
  deleteImportMappingPresetSupabase,
  listImportMappingPresetsSupabase,
  recordImportJobInSupabase,
  updateImportMappingPresetSupabase,
} from '@/lib/actions/supabase-imports-batches';
import type {
  ImportColumnMappingItem,
  ImportDestinationField,
  ImportMappingPreset,
  ImportPresetScope,
  ImportValidationSummary,
  UserAccount,
} from '@/types/buildx';

export async function listImportMappingPresets(
  scope?: ImportPresetScope,
): Promise<ImportMappingPreset[]> {
  return listImportMappingPresetsSupabase(scope);
}

export async function createImportMappingPreset(
  actor: UserAccount,
  input: {
    name: string;
    scope: ImportPresetScope;
    description?: string;
    mappings: ImportColumnMappingItem[];
    customFields?: ImportDestinationField[];
  },
): Promise<ImportMappingPreset> {
  return createImportMappingPresetSupabase(actor, input);
}

export async function updateImportMappingPreset(
  id: string,
  input: {
    name?: string;
    scope?: ImportPresetScope;
    description?: string;
    mappings?: ImportColumnMappingItem[];
    customFields?: ImportDestinationField[];
  },
): Promise<ImportMappingPreset | null> {
  return updateImportMappingPresetSupabase(id, input);
}

export async function deleteImportMappingPreset(id: string): Promise<boolean> {
  return deleteImportMappingPresetSupabase(id);
}

export async function recordImportJobInDb(
  actor: UserAccount,
  input: {
    scope: ImportPresetScope;
    fileName: string;
    worksheetName: string;
    summary: ImportValidationSummary;
  },
): Promise<string> {
  return recordImportJobInSupabase(actor, input);
}
