import { createClient } from '@/lib/supabase/client';
import { Profile } from '@/types';

export type AccountRoleTable = 'teachers' | 'parents' | null;

const supabase = createClient();

export async function getRoleAccountProfile(
  userId: string,
  roleTable: AccountRoleTable
): Promise<Profile | null> {
  if (!roleTable) {
    const { data: prof, error: profError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (profError || !prof) return null;
    return prof as Profile;
  }

  const [{ data: prof, error: profError }, { data: roleRow }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase.from(roleTable).select('*').eq('id', userId).maybeSingle(),
  ]);

  if (profError || !prof) return null;
  return { ...prof, ...(roleRow || {}) } as Profile;
}

export async function uploadAccountAvatar(userId: string, file: File): Promise<string> {
  const ext = file.name.split('.').pop() || 'jpg';
  const filePath = `avatars/${userId}-${Date.now()}.${ext}`;

  let uploadRes = await supabase.storage.from('avatars').upload(filePath, file, { upsert: true });
  let bucketUsed = 'avatars';

  if (uploadRes.error) {
    uploadRes = await supabase.storage
      .from('channel_media')
      .upload(filePath, file, { upsert: true });
    bucketUsed = 'channel_media';
  }

  if (!uploadRes.error) {
    const { data } = supabase.storage.from(bucketUsed).getPublicUrl(filePath);
    if (data?.publicUrl) {
      return data.publicUrl;
    }
  }

  throw new Error('Failed to upload profile photo');
}

export async function updateRoleAccountProfile(
  userId: string,
  roleTable: AccountRoleTable,
  updates: { name?: string; phone?: string | null; photo_url?: string | null }
): Promise<Profile> {
  const now = new Date().toISOString();
  const payload: Record<string, string | null> = { updated_at: now };

  if (updates.name !== undefined) payload.name = updates.name.trim();
  if (updates.phone !== undefined) payload.phone = updates.phone ? updates.phone.trim() : null;
  if (updates.photo_url !== undefined) payload.photo_url = updates.photo_url;

  const [profRes, roleRes] = await Promise.all([
    supabase.from('profiles').update(payload).eq('id', userId),
    roleTable
      ? supabase.from(roleTable).update(payload).eq('id', userId)
      : Promise.resolve({ error: null }),
  ]);

  if (profRes.error) {
    throw new Error(profRes.error.message || 'Failed to update profile');
  }

  if (roleTable && roleRes.error) {
    console.warn(`[account-profile-service] ${roleTable} sync warning:`, roleRes.error.message);
  }

  const refreshed = await getRoleAccountProfile(userId, roleTable);
  if (!refreshed) {
    throw new Error('Updated profile could not be reloaded');
  }
  return refreshed;
}
