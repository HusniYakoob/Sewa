"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit, isUuid, requireAdmin } from "@/lib/server/guards";
import { ROLE_INFO, STAFF_ROLES } from "@/lib/console-roles";

const ERRORS: Record<string, string> = {
  not_found: "No account has that email address. Ask them to sign up in the app first.",
  is_seller: "That is a provider account. Team members need their own customer account.",
  bad_role: "Pick at least one role from the list.",
  self: "You cannot take Owner away from yourself. Ask another owner.",
  last_owner: "Sewa needs at least one owner, so this owner cannot be changed.",
};

function back(msg: string): never {
  redirect(`/admin/team?msg=${encodeURIComponent(msg)}`);
}

function rolesFrom(formData: FormData): string[] {
  const picked = formData.getAll("roles").map(String);
  return STAFF_ROLES.filter((r) => picked.includes(r));
}

function label(roles: string[]): string {
  return roles.length ? roles.map((r) => ROLE_INFO[r as keyof typeof ROLE_INFO]?.label ?? r).join(", ") : "none";
}

async function apply(target: string, roles: string[], name: string, before: string[]) {
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  const { data, error } = await ctx.admin.rpc("set_staff", { p_target: target, p_roles: roles, p_by: ctx.adminId });
  const res = (data ?? {}) as { ok?: boolean; error?: string; changed?: boolean };
  if (error || !res.ok) back(ERRORS[res.error ?? ""] ?? "That did not work. Please try again.");
  await audit(ctx.admin, ctx.adminId, roles.length ? "set_staff_roles" : "removed_staff", "user", target, {
    changes: { roles: { from: before, to: roles } },
    note: roles.length ? `${name}: ${label(roles)}` : `${name} left the console team`,
  });
  revalidatePath("/admin/team");
}

/** Add an existing customer account to the console team. */
export async function addStaff(formData: FormData) {
  const ctx = await requireAdmin("setup");
  if (!ctx) redirect("/home");
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const roles = rolesFrom(formData);
  if (!email.includes("@")) back("Enter their email address.");
  if (!roles.length) back(ERRORS.bad_role);
  const { data: person } = await ctx.admin.from("profiles").select("id, full_name, role, staff_roles").ilike("email", email).maybeSingle();
  const p = person as { id: string; full_name: string | null; role: string; staff_roles: string[] | null } | null;
  if (!p) back(ERRORS.not_found);
  if (p.role === "admin") back("They are already on the team. Change their roles below.");
  await apply(p.id, roles, p.full_name || email, []);
  back(`${p.full_name || email} is on the team. They set up an authenticator app the first time they open the console.`);
}

/** Change a team member's roles. */
export async function saveStaffRoles(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) back("Something went wrong. Please try again.");
  const roles = rolesFrom(formData);
  if (!roles.length) back("Pick at least one role, or use Remove From Team.");
  const before = formData.getAll("before").map(String);
  const name = String(formData.get("name") ?? "Team member").slice(0, 120);
  await apply(id, roles, name, before);
  back(`Roles saved for ${name}.`);
}

/** Take someone off the console team; their account becomes a customer account again. */
export async function removeStaff(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) back("Something went wrong. Please try again.");
  const before = formData.getAll("before").map(String);
  const name = String(formData.get("name") ?? "Team member").slice(0, 120);
  await apply(id, [], name, before);
  back(`${name} is no longer on the team.`);
}
