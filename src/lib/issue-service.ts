import crypto from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/server';

export type IssueStatus = 'open' | 'in_progress' | 'resolved';

export interface UserIssueRecord {
  id: string;
  reporter_name: string;
  reporter_contact: string;
  description: string;
  photo_url: string | null;
  photo_storage_path: string | null;
  page_path: string | null;
  reporter_user_id: string | null;
  reporter_role: string | null;
  status: IssueStatus;
  admin_notes: string | null;
  resolved_at: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateIssueInput {
  reporterName: string;
  reporterContact: string;
  description: string;
  pagePath?: string | null;
  reporterUserId?: string | null;
  reporterRole?: string | null;
  photoBuffer?: Buffer | null;
  photoMimeType?: string | null;
  photoOriginalName?: string | null;
}

const ISSUES_TABLE = 'user_issues';
const ISSUE_RECORDS_BUCKET = 'user_issues';
const ISSUE_PROOFS_BUCKET = 'issue_proofs';
const RECORDS_PREFIX = 'records';

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = (error.message || '').toLowerCase();
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

async function ensureBucket(bucketName: string, isPublic: boolean): Promise<void> {
  const service = createServiceClient();
  const { data: existing } = await service.storage.getBucket(bucketName);
  if (!existing) {
    const { error } = await service.storage.createBucket(bucketName, {
      public: isPublic,
      fileSizeLimit: 5 * 1024 * 1024,
    });
    if (error && !error.message.toLowerCase().includes('already exists')) {
      throw new Error(`Storage bucket initialization failed (${bucketName}): ${error.message}`);
    }
  }
}

function getSafeFileExtension(originalName?: string | null, mimeType?: string | null): string {
  const mimeMap: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  if (mimeType && mimeMap[mimeType]) return mimeMap[mimeType];
  const ext = originalName?.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (ext && ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) return ext;
  return 'png';
}

async function uploadPhotoProof(
  issueId: string,
  buffer: Buffer,
  mimeType: string,
  originalName?: string | null
): Promise<{ url: string; storagePath: string }> {
  await ensureBucket(ISSUE_PROOFS_BUCKET, true);
  const service = createServiceClient();
  const ext = getSafeFileExtension(originalName, mimeType);
  const storagePath = `proofs/${issueId}_${Date.now()}.${ext}`;

  const { error: uploadError } = await service.storage
    .from(ISSUE_PROOFS_BUCKET)
    .upload(storagePath, buffer, {
      contentType: mimeType,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Photo upload failed: ${uploadError.message}`);
  }

  const { data: urlData } = service.storage.from(ISSUE_PROOFS_BUCKET).getPublicUrl(storagePath);
  return {
    url: urlData.publicUrl,
    storagePath,
  };
}

async function saveRecordToFallbackBucket(record: UserIssueRecord): Promise<void> {
  await ensureBucket(ISSUE_RECORDS_BUCKET, false);
  const service = createServiceClient();
  const payload = Buffer.from(JSON.stringify(record), 'utf8');
  const filePath = `${RECORDS_PREFIX}/${record.id}.json`;

  const { error } = await service.storage.from(ISSUE_RECORDS_BUCKET).upload(filePath, payload, {
    contentType: 'application/json',
    upsert: true,
  });

  if (error) {
    throw new Error(`Failed to store issue record: ${error.message}`);
  }
}

async function listRecordsFromFallbackBucket(): Promise<UserIssueRecord[]> {
  const service = createServiceClient();
  const { data: bucket } = await service.storage.getBucket(ISSUE_RECORDS_BUCKET);
  if (!bucket) return [];

  const { data: files, error } = await service.storage
    .from(ISSUE_RECORDS_BUCKET)
    .list(RECORDS_PREFIX, {
      limit: 500,
      sortBy: { column: 'created_at', order: 'desc' },
    });

  if (error || !files || files.length === 0) return [];

  const jsonFiles = files.filter((f) => f.name.endsWith('.json'));
  const downloaded = await Promise.all(
    jsonFiles.map(async (file) => {
      const { data: blob, error: dlErr } = await service.storage
        .from(ISSUE_RECORDS_BUCKET)
        .download(`${RECORDS_PREFIX}/${file.name}`);
      if (dlErr || !blob) return null;
      try {
        const text = await blob.text();
        return JSON.parse(text) as UserIssueRecord;
      } catch {
        return null;
      }
    })
  );

  return downloaded
    .filter((item): item is UserIssueRecord => Boolean(item))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

async function getRecordFromFallbackBucket(id: string): Promise<UserIssueRecord | null> {
  const service = createServiceClient();
  const { data: blob, error } = await service.storage
    .from(ISSUE_RECORDS_BUCKET)
    .download(`${RECORDS_PREFIX}/${id}.json`);
  if (error || !blob) return null;
  try {
    return JSON.parse(await blob.text()) as UserIssueRecord;
  } catch {
    return null;
  }
}

export const IssueService = {
  async createIssue(input: CreateIssueInput): Promise<UserIssueRecord> {
    const service = createServiceClient();
    const issueId = crypto.randomUUID();
    const now = new Date().toISOString();

    let photoUrl: string | null = null;
    let photoStoragePath: string | null = null;

    if (input.photoBuffer && input.photoMimeType) {
      const uploaded = await uploadPhotoProof(
        issueId,
        input.photoBuffer,
        input.photoMimeType,
        input.photoOriginalName
      );
      photoUrl = uploaded.url;
      photoStoragePath = uploaded.storagePath;
    }

    const record: UserIssueRecord = {
      id: issueId,
      reporter_name: input.reporterName.trim(),
      reporter_contact: input.reporterContact.trim(),
      description: input.description.trim(),
      photo_url: photoUrl,
      photo_storage_path: photoStoragePath,
      page_path: input.pagePath?.trim() || null,
      reporter_user_id: input.reporterUserId || null,
      reporter_role: input.reporterRole || null,
      status: 'open',
      admin_notes: null,
      resolved_at: null,
      resolved_by: null,
      created_at: now,
      updated_at: now,
    };

    const { data, error } = await service
      .from(ISSUES_TABLE)
      .insert(record)
      .select()
      .single();

    if (!error && data) {
      return data as UserIssueRecord;
    }

    if (isMissingTableError(error)) {
      await saveRecordToFallbackBucket(record);
      return record;
    }

    throw new Error(error?.message || 'Failed to save issue report.');
  },

  async listIssues(): Promise<UserIssueRecord[]> {
    const service = createServiceClient();
    const { data, error } = await service
      .from(ISSUES_TABLE)
      .select('*')
      .order('created_at', { ascending: false });

    const fallbackRecords = await listRecordsFromFallbackBucket().catch(() => [] as UserIssueRecord[]);

    if (isMissingTableError(error)) {
      return fallbackRecords;
    }

    if (error) {
      if (fallbackRecords.length > 0) return fallbackRecords;
      throw new Error(error.message);
    }

    const tableRows = (data || []) as UserIssueRecord[];
    if (fallbackRecords.length === 0) return tableRows;

    const seen = new Set(tableRows.map((r) => r.id));
    return [...tableRows, ...fallbackRecords.filter((r) => !seen.has(r.id))].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  async updateIssueStatus(params: {
    id: string;
    status: IssueStatus;
    adminNotes?: string | null;
    adminId: string;
  }): Promise<UserIssueRecord> {
    const service = createServiceClient();
    const now = new Date().toISOString();

    const updatePayload = {
      status: params.status,
      admin_notes: params.adminNotes !== undefined ? params.adminNotes?.trim() || null : undefined,
      resolved_at: params.status === 'resolved' ? now : null,
      resolved_by: params.status === 'resolved' ? params.adminId : null,
      updated_at: now,
    };

    const cleanUpdates = Object.fromEntries(
      Object.entries(updatePayload).filter(([, val]) => val !== undefined)
    );

    const { data, error } = await service
      .from(ISSUES_TABLE)
      .update(cleanUpdates)
      .eq('id', params.id)
      .select()
      .single();

    if (!error && data) {
      return data as UserIssueRecord;
    }

    // Fallback storage record update if table isn't provisioned yet or record lives in bucket
    const existing = await getRecordFromFallbackBucket(params.id);
    if (existing) {
      const updated: UserIssueRecord = {
        ...existing,
        status: params.status,
        admin_notes:
          params.adminNotes !== undefined ? params.adminNotes?.trim() || null : existing.admin_notes,
        resolved_at: params.status === 'resolved' ? now : null,
        resolved_by: params.status === 'resolved' ? params.adminId : null,
        updated_at: now,
      };
      await saveRecordToFallbackBucket(updated);
      return updated;
    }

    if (isMissingTableError(error)) {
      throw new Error('Issue record not found.');
    }

    throw new Error(error?.message || 'Failed to update issue.');
  },

  async deleteIssue(id: string): Promise<void> {
    const service = createServiceClient();

    // Clean up attached photo proof if present
    let photoPath: string | null = null;

    const { data: row, error: fetchErr } = await service
      .from(ISSUES_TABLE)
      .select('photo_storage_path')
      .eq('id', id)
      .maybeSingle();

    if (!isMissingTableError(fetchErr) && row?.photo_storage_path) {
      photoPath = row.photo_storage_path;
    }

    if (!isMissingTableError(fetchErr)) {
      await service.from(ISSUES_TABLE).delete().eq('id', id);
    }

    const fallbackRow = await getRecordFromFallbackBucket(id);
    if (fallbackRow) {
      if (!photoPath && fallbackRow.photo_storage_path) {
        photoPath = fallbackRow.photo_storage_path;
      }
      await service.storage.from(ISSUE_RECORDS_BUCKET).remove([`${RECORDS_PREFIX}/${id}.json`]);
    }

    if (photoPath) {
      try {
        await service.storage.from(ISSUE_PROOFS_BUCKET).remove([photoPath]);
      } catch {
        // Best-effort cleanup of deleted photo proof
      }
    }
  },
};
