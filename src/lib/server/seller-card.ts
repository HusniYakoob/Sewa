import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { portfolioLimit, sellerPhotoUrl } from "@/lib/seller-page";

export type SellerCard = {
  id: string;
  userId: string;
  handle: string | null;
  name: string;
  avatarUrl: string | null;
  headline: string | null;
  bio: string | null;
  verified: boolean;
  isPro: boolean;
  rating: number;
  reviews: number;
  jobs: number;
  areas: string[];
  since: number;
  isPublic: boolean;
  suspended: boolean;
  photoLimit: number;
  photos: { id: string; url: string; caption: string | null }[];
  services: { id: string; title: string }[];
  serviceCount: number;
};

type Row = {
  id: string;
  user_id: string;
  handle: string | null;
  headline: string | null;
  description: string | null;
  service_areas: string[] | null;
  rating: number;
  total_reviews: number;
  total_bookings: number;
  nic_verified: boolean;
  suspended: boolean | null;
  profile_public: boolean | null;
  created_at: string;
  plan: { key: string; portfolio_limit: number | null } | null;
  profile: { full_name: string | null; avatar_url: string | null } | null;
};

/**
 * Everything the share card and the public page show about one seller, by
 * handle or id. Read with the server key and only public fields; the caller
 * decides who may see a private or suspended seller.
 */
export async function loadSellerCard(where: { handle: string } | { id: string }): Promise<SellerCard | null> {
  const admin = createAdminClient();
  let q = admin
    .from("seller_profiles")
    .select(
      "id, user_id, handle, headline, description, service_areas, rating, total_reviews, total_bookings, nic_verified, suspended, profile_public, created_at, plan:plans(key, portfolio_limit), profile:profiles(full_name, avatar_url)",
    );
  q = "handle" in where ? q.eq("handle", where.handle) : q.eq("id", where.id);
  const { data } = await q.maybeSingle();
  if (!data) return null;
  const r = data as unknown as Row;
  const limit = portfolioLimit(r.plan?.key, r.plan?.portfolio_limit);

  const [{ data: photoRows }, { data: serviceRows, count }] = await Promise.all([
    admin
      .from("seller_photos")
      .select("id, path, caption")
      .eq("seller_id", r.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(Math.max(limit, 1)),
    admin
      .from("services")
      .select("id, title", { count: "exact" })
      .eq("seller_id", r.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(3),
  ]);

  return {
    id: r.id,
    userId: r.user_id,
    handle: r.handle,
    name: r.profile?.full_name || "",
    avatarUrl: r.profile?.avatar_url ?? null,
    headline: r.headline,
    bio: r.description,
    verified: r.nic_verified,
    isPro: Boolean(r.plan?.key && r.plan.key !== "starter"),
    rating: Number(r.rating) || 0,
    reviews: r.total_reviews,
    jobs: r.total_bookings,
    areas: r.service_areas ?? [],
    since: new Date(r.created_at).getFullYear(),
    isPublic: r.profile_public !== false,
    suspended: Boolean(r.suspended),
    photoLimit: limit,
    photos: ((photoRows ?? []) as { id: string; path: string; caption: string | null }[])
      .slice(0, limit)
      .map((p) => ({ id: p.id, url: sellerPhotoUrl(p.path), caption: p.caption })),
    services: (serviceRows ?? []) as { id: string; title: string }[],
    serviceCount: count ?? 0,
  };
}
