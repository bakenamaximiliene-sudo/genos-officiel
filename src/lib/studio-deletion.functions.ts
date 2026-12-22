import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function adminDb() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

function isOfficialAdmin(claims: unknown) {
  if (!claims || typeof claims !== "object") return false;
  const c = claims as { email?: unknown; email_verified?: unknown };
  return typeof c.email === "string" && c.email.toLowerCase() === "billongekengjosephmariedevaleu@gmail.com" && c.email_verified === true;
}

export const deleteStudioProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb();
    const { data: project, error: readError } = await db.from("projects").select("id, user_id, deleted_at").eq("id", data.projectId).maybeSingle();
    if (readError || !project || project.user_id !== context.userId) throw new Error("Projet introuvable ou accès refusé.");
    if (project.deleted_at) throw new Error("Ce projet est déjà dans les projets supprimés.");
    const deletedAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
    const { error: updateProjectError } = await db.from("projects").update({ deleted_at: deletedAt, updated_at: deletedAt }).eq("id", data.projectId).eq("user_id", context.userId);
    if (updateProjectError) throw new Error("Impossible de supprimer ce projet.");
    const { error: updateContentError } = await db.from("published_contents").update({ creator_deleted_at: deletedAt, expires_at: expiresAt }).eq("project_id", data.projectId).eq("status", "published");
    if (updateContentError) {
      await db.from("projects").update({ deleted_at: null }).eq("id", data.projectId);
      throw new Error("La publication n'a pas pu être placée en conservation. Réessayez.");
    }
    return { ok: true, expiresAt };
  });

export const listMyDeletedStudioProjects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb();
    const { data, error } = await db.from("projects").select("id,title,kind,status,deleted_at,updated_at").eq("user_id", context.userId).not("deleted_at", "is", null).order("deleted_at", { ascending: false });
    if (error) throw new Error("Impossible de charger les projets supprimés.");
    const ids = (data ?? []).map((p: any) => p.id);
    const [contents, requests] = await Promise.all([
      ids.length ? db.from("published_contents").select("project_id,expires_at,status").in("project_id", ids) : Promise.resolve({ data: [], error: null }),
      ids.length ? db.from("studio_project_restore_requests").select("id,project_id,status,reason,created_at,reviewed_at,admin_note").in("project_id", ids).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    ]);
    if (contents.error || requests.error) throw new Error("Impossible de charger l'historique des projets.");
    return (data ?? []).map((p: any) => ({
      ...p,
      publication: (contents.data ?? []).find((c: any) => c.project_id === p.id) ?? null,
      restoreRequest: (requests.data ?? []).find((r: any) => r.project_id === p.id) ?? null,
    }));
  });

export const requestStudioProjectRestore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), reason: z.string().trim().min(10).max(2000) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb();
    const { data: project, error } = await db.from("projects").select("id,user_id,deleted_at").eq("id", data.projectId).maybeSingle();
    if (error || !project || project.user_id !== context.userId || !project.deleted_at) throw new Error("Projet supprimé introuvable.");
    if (Date.now() - Date.parse(project.deleted_at) >= 180 * 24 * 60 * 60 * 1000) throw new Error("Le délai de restauration de 180 jours est expiré.");
    const { data: pending } = await db.from("studio_project_restore_requests").select("id").eq("project_id", data.projectId).eq("status", "pending").maybeSingle();
    if (pending) throw new Error("Une demande de restauration est déjà en attente.");
    const { error: insertError } = await db.from("studio_project_restore_requests").insert({ project_id: data.projectId, user_id: context.userId, reason: data.reason });
    if (insertError) throw new Error("Impossible d'envoyer la demande à l'administrateur.");
    return { ok: true };
  });

export const reviewStudioProjectRestore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ requestId: z.string().uuid(), decision: z.enum(["approved", "rejected"]), note: z.string().max(1000).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!isOfficialAdmin(context.claims)) throw new Error("Accès administrateur refusé.");
    const db = await adminDb();
    const { data: request, error } = await db.from("studio_project_restore_requests").select("id,project_id,status").eq("id", data.requestId).maybeSingle();
    if (error || !request || request.status !== "pending") throw new Error("Demande introuvable ou déjà traitée.");
    if (data.decision === "approved") {
      const { data: project, error: projectError } = await db.from("projects").select("id,deleted_at").eq("id", request.project_id).maybeSingle();
      if (projectError || !project?.deleted_at || Date.now() - Date.parse(project.deleted_at) >= 180 * 24 * 60 * 60 * 1000) throw new Error("Le délai de restauration est expiré.");
      const { error: restoreProjectError } = await db.from("projects").update({ deleted_at: null, updated_at: new Date().toISOString() }).eq("id", request.project_id);
      if (restoreProjectError) throw new Error("Restauration du projet impossible.");
      const { error: restoreContentError } = await db.from("published_contents").update({ creator_deleted_at: null, expires_at: null, status: "published" }).eq("project_id", request.project_id).eq("creator_deleted_at", project.deleted_at);
      if (restoreContentError) throw new Error("Le projet est restauré, mais la publication n'a pas pu être réactivée.");
    }
    const { error: reviewError } = await db.from("studio_project_restore_requests").update({
      status: data.decision, admin_user_id: context.userId, admin_note: data.note?.trim() || null, reviewed_at: new Date().toISOString(),
    }).eq("id", data.requestId).eq("status", "pending");
    if (reviewError) throw new Error("Impossible d'enregistrer la décision.");
    return { ok: true };
  });
