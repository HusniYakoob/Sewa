-- ============================================================================
-- 0024: the fitness concept was taken out of Sewa's artwork, so the Personal
-- Fitness category added in 0023 is hidden. It had no ads. Safe to run again.
-- ============================================================================
update public.categories set is_active = false
where slug = 'fitness'
  and not exists (
    select 1 from public.services s
    join public.categories c on c.id = s.category_id
    where c.slug = 'fitness' and s.deleted_at is null
  );
