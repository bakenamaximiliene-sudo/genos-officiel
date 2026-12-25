import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

type AdminContext = { userId: string; claims: unknown };
const ADMIN_EMAIL = 'billongekengjosephmariedevaleu@gmail.com';
const PBKDF2_ITERATIONS = 310_000;
const SESSION_HOURS = 8;
const REMEMBER_SESSION_DAYS = 30;

export async function isOfficialGenosAccount(context: AdminContext) {
  const db = await database();
  const [authResult, roleResult, profileResult] = await Promise.all([
    db.auth.admin.getUserById(context.userId),
    db.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle(),
    db.from('profiles').select('username,is_official').eq('user_id', context.userId).maybeSingle(),
  ]);
  const account = authResult.data?.user;
  return !authResult.error
    && !roleResult.error
    && !profileResult.error
    && typeof account?.email === 'string'
    && account.email.toLowerCase() === ADMIN_EMAIL
    && Boolean(account.email_confirmed_at)
    && roleResult.data?.role === 'admin'
    && profileResult.data?.username === 'genos'
    && profileResult.data?.is_official === true;
}
async function database() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin as any;
}
function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
}
function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}
function fromHex(value: string) {
  return new Uint8Array(value.match(/.{1,2}/g)?.map((part) => Number.parseInt(part, 16)) ?? []);
}
async function digest(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return toHex(new Uint8Array(bytes));
}
async function derivePassword(password: string, saltHex: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: PBKDF2_ITERATIONS }, key, 256);
  return toHex(new Uint8Array(bits));
}
function randomHex(size: number) {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}
async function issueSession(userId: string, rememberMe = false) {
  const db = await database();
  const token = randomHex(32);
  const { error } = await db.from('admin_dashboard_sessions').insert({
    token_hash: await digest(token),
    user_id: userId,
    expires_at: new Date(Date.now() + (rememberMe ? REMEMBER_SESSION_DAYS * 24 * 60 * 60 * 1000 : SESSION_HOURS * 60 * 60 * 1000)).toISOString(),
  });
  if (error) throw new Error('Impossible d’ouvrir la session administrateur.');
  await db.from('admin_dashboard_sessions').delete().lt('expires_at', new Date().toISOString());
  return token;
}
async function readCredentials(userId: string) {
  const db = await database();
  const { data, error } = await db.from('admin_dashboard_credentials')
    .select('user_id,password_salt,password_hash,failed_attempts,locked_until')
    .eq('user_id', userId).maybeSingle();
  if (error) throw new Error('Sécurité administrateur indisponible.');
  return data;
}
export async function getAdminDashboardStatus(context: AdminContext, token?: string) {
  if (!(await isOfficialGenosAccount(context))) return { isAdmin: false, setupRequired: false, unlocked: false };
  const credentials = await readCredentials(context.userId);
  let unlocked = false;
  if (credentials && token) {
    try { await requireAdminDashboard(context, token); unlocked = true; } catch { unlocked = false; }
  }
  return { isAdmin: true, setupRequired: !credentials, unlocked };
}
export async function requireAdminDashboard(context: AdminContext, token: string | undefined) {
  if (!(await isOfficialGenosAccount(context)) || !token || token.length < 32 || token.length > 128) {
    throw new Error('Déverrouillez le tableau de bord administrateur.');
  }
  const db = await database();
  const { data, error } = await db.from('admin_dashboard_sessions')
    .select('token_hash').eq('token_hash', await digest(token)).eq('user_id', context.userId)
    .is('revoked_at', null).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (error || !data) throw new Error('Session administrateur expirée. Déverrouillez à nouveau le tableau de bord.');
}
async function checkPassword(userId: string, password: string) {
  const credentials = await readCredentials(userId);
  if (!credentials) throw new Error('Créez d’abord votre mot de passe administrateur.');
  if (credentials.locked_until && Date.parse(credentials.locked_until) > Date.now()) {
    throw new Error('Trop de tentatives. Réessayez dans 15 minutes.');
  }
  const candidate = await derivePassword(password, credentials.password_salt);
  if (!constantTimeEqual(candidate, credentials.password_hash)) {
    const attempts = Number(credentials.failed_attempts ?? 0) + 1;
    const db = await database();
    await db.from('admin_dashboard_credentials').update({
      failed_attempts: attempts >= 5 ? 0 : attempts,
      locked_until: attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq('user_id', userId);
    throw new Error(attempts >= 5 ? 'Trop de tentatives. Compte verrouillé pendant 15 minutes.' : 'Mot de passe incorrect.');
  }
  return credentials;
}
const passwordInput = z.string().min(12, 'Le mot de passe doit contenir au moins 12 caractères.').max(128);
export const createAdminDashboardPassword = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ password: passwordInput, confirmation: passwordInput, rememberMe: z.boolean().optional().default(false) }).refine((v) => v.password === v.confirmation, 'Les mots de passe ne correspondent pas.').parse(data))
  .handler(async ({ data, context }) => {
    if (!(await isOfficialGenosAccount(context))) throw new Error('Compte administrateur non autorisé.');
    const existing = await readCredentials(context.userId);
    if (existing) throw new Error('Le mot de passe administrateur existe déjà. Déverrouillez le tableau de bord.');
    const salt = randomHex(16);
    const db = await database();
    const { error } = await db.from('admin_dashboard_credentials').insert({
      user_id: context.userId, password_salt: salt,
      password_hash: await derivePassword(data.password, salt),
    });
    if (error) throw new Error('Création impossible. Actualisez puis réessayez.');
    return { token: await issueSession(context.userId, data.rememberMe) };
  });
export const unlockAdminDashboard = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ password: z.string().min(1).max(128), rememberMe: z.boolean().optional().default(false) }).parse(data))
  .handler(async ({ data, context }) => {
    if (!(await isOfficialGenosAccount(context))) throw new Error('Compte administrateur non autorisé.');
    await checkPassword(context.userId, data.password);
    const db = await database();
    await db.from('admin_dashboard_credentials').update({ failed_attempts: 0, locked_until: null, updated_at: new Date().toISOString() }).eq('user_id', context.userId);
    return { token: await issueSession(context.userId, data.rememberMe) };
  });
export const lockAdminDashboard = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ token: z.string().min(32).max(128) }).parse(data))
  .handler(async ({ data, context }) => {
    const db = await database();
    await db.from('admin_dashboard_sessions').update({ revoked_at: new Date().toISOString() })
      .eq('token_hash', await digest(data.token)).eq('user_id', context.userId).is('revoked_at', null);
    return { ok: true };
  });

export const changeAdminDashboardPassword = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({
    token: z.string().min(32).max(128),
    rememberMe: z.boolean().optional().default(false),
    currentPassword: z.string().min(1).max(128),
    newPassword: passwordInput,
    confirmation: passwordInput,
  }).refine((v) => v.newPassword === v.confirmation, 'Les nouveaux mots de passe ne correspondent pas.').parse(data))
  .handler(async ({ data, context }) => {
    await requireAdminDashboard(context, data.token);
    await checkPassword(context.userId, data.currentPassword);
    const salt = randomHex(16);
    const db = await database();
    const { error } = await db.from('admin_dashboard_credentials').update({
      password_salt: salt,
      password_hash: await derivePassword(data.newPassword, salt),
      failed_attempts: 0,
      locked_until: null,
      updated_at: new Date().toISOString(),
    }).eq('user_id', context.userId);
    if (error) throw new Error('Modification du mot de passe impossible.');
    await db.from('admin_dashboard_sessions').update({ revoked_at: new Date().toISOString() })
      .eq('user_id', context.userId).is('revoked_at', null);
    return { token: await issueSession(context.userId, data.rememberMe) };
  });
