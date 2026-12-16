-- FOSTA : profils des comptes (FAUCONDEV, mode compatible Supabase)
create table if not exists public.profils (
  user_id uuid primary key default auth.uid(),
  prenom text,
  nom text,
  espace text not null default 'famille' check (espace in ('famille','auxiliaire','admin')),
  cree_le timestamptz not null default now()
);
alter table public.profils enable row level security;
create policy "profil_lecture" on public.profils for select to authenticated using (auth.uid() = user_id);
create policy "profil_ajout" on public.profils for insert to authenticated with check (auth.uid() = user_id);
create policy "profil_maj" on public.profils for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
