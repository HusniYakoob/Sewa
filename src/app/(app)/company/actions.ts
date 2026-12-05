"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMyCompany } from "@/lib/server/company";
import { blockedBy } from "@/lib/server/settings";
import { allow, TOO_MANY } from "@/lib/server/rate-limit";
import { isUuid } from "@/lib/server/guards";

export interface CompanyState {
  error?: string;
  ok?: string;
}

function field(formData: FormData, key: string, max: number): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

/** Apply for a company account. Sewa checks the business registration before approving. */
export async function applyForCompany(_prev: CompanyState, formData: FormData): Promise<CompanyState> {
  const paused = await blockedBy("corporate");
  if (paused) return { error: paused };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You are signed out." };
  if (!(await allow(`company:${user.id}`, 3, 86400))) return { error: TOO_MANY };
  if (await getMyCompany()) return { error: "You already belong to a company account." };

  const row = {
    name: field(formData, "name", 120),
    br_number: field(formData, "br_number", 40),
    contact_name: field(formData, "contact_name", 120),
    contact_phone: field(formData, "contact_phone", 20),
    contact_email: field(formData, "contact_email", 200),
    billing_address: field(formData, "billing_address", 400),
  };
  if (Object.values(row).some((v) => v.length < 2)) return { error: "Please fill in every field." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.contact_email)) return { error: "Enter a valid email address." };
  if (!/^\+?[\d\s-]{9,20}$/.test(row.contact_phone)) return { error: "Enter a valid phone number." };

  const admin = createAdminClient();
  const { data: company, error } = await admin
    .from("companies")
    .insert({ ...row, created_by: user.id, status: "pending" })
    .select("id")
    .single();
  if (error || !company) return { error: "Your application could not be sent. Please try again." };
  await admin.from("company_members").insert({ company_id: company.id, user_id: user.id, role: "owner", added_by: user.id });
  revalidatePath("/company");
  return { ok: "Application sent. We will check your business registration and let you know." };
}

/** Add a person who already has a Sewa account, by their email or phone number. */
export async function addCompanyMember(_prev: CompanyState, formData: FormData): Promise<CompanyState> {
  const company = await getMyCompany();
  if (!company || !["owner", "admin"].includes(company.myRole)) return { error: "Only company admins can add people." };
  if (company.status !== "approved") return { error: "Your company account is not active yet." };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You are signed out." };
  if (!(await allow(`company-add:${user.id}`, 20, 3600))) return { error: TOO_MANY };

  const who = field(formData, "who", 200);
  const role = field(formData, "role", 10) === "admin" ? "admin" : "staff";
  if (!who) return { error: "Enter an email address or phone number." };
  if (who.includes("@") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(who)) {
    return { error: "Enter a valid email address." };
  }

  const admin = createAdminClient();
  const digits = who.replace(/\D/g, "");
  const query = who.includes("@")
    ? admin.from("profiles").select("id").ilike("email", who.replace(/[\\%_]/g, (c) => `\\${c}`)).limit(1)
    : admin.from("profiles").select("id").like("phone", `%${digits.slice(-9)}`).limit(1);
  const { data: found } = digits.length >= 9 || who.includes("@") ? await query : { data: [] };
  const personId = (found as { id: string }[] | null)?.[0]?.id;
  if (!personId) return { error: "No Sewa account uses that email or number. Ask them to sign up first." };

  const { error } = await admin
    .from("company_members")
    .insert({ company_id: company.id, user_id: personId, role, added_by: user.id });
  if (error) return { error: "This person already belongs to a company account." };
  revalidatePath("/company");
  return { ok: "Added." };
}

/** Remove a member (owners cannot be removed here). */
export async function removeCompanyMember(formData: FormData): Promise<void> {
  const company = await getMyCompany();
  const userId = String(formData.get("user_id") ?? "");
  if (!company || !["owner", "admin"].includes(company.myRole) || !isUuid(userId)) redirect("/company");
  await createAdminClient()
    .from("company_members")
    .delete()
    .eq("company_id", company.id)
    .eq("user_id", userId)
    .neq("role", "owner");
  revalidatePath("/company");
}
