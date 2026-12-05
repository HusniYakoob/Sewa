import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Company } from "@/lib/supabase/types";

export type CompanyRole = "owner" | "admin" | "staff";

/** The signed-in person's company and their role in it, if they belong to one. */
export async function getMyCompany(): Promise<(Company & { myRole: CompanyRole }) | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("company_members")
    .select("role, company:companies(*)")
    .eq("user_id", user.id)
    .maybeSingle();
  const row = data as unknown as { role: CompanyRole; company: Company | null } | null;
  if (!row?.company) return null;
  return { ...row.company, myRole: row.role };
}
