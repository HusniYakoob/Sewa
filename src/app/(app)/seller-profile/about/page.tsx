import { redirect } from "next/navigation";
import { getCurrentSellerProfile } from "@/lib/auth";
import { AppHeader } from "@/components/nav/app-header";
import { getDictionary } from "@/i18n/server";
import { AboutForm } from "./about-form";

export default async function SellerAboutPage() {
  const [seller, t] = await Promise.all([getCurrentSellerProfile(), getDictionary()]);
  if (!seller) redirect("/account");
  const s = seller as unknown as { headline?: string | null; description?: string | null; gender?: string | null };
  return (
    <div className="pb-24">
      <AppHeader title={t.sp.about.title} subtitle={t.sp.about.intro} backHref="/seller-profile" backLabel={t.sp.hub.title} />
      <AboutForm
        headline={s.headline ?? ""}
        description={s.description ?? ""}
        gender={s.gender === "woman" || s.gender === "man" ? s.gender : ""}
      />
    </div>
  );
}
