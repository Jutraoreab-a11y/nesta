-- FOSTA : l'espace « admin » ne peut plus être choisi par l'utilisateur, il se donne seulement en base.
drop policy if exists "profil_ajout" on public.profils;
drop policy if exists "profil_maj" on public.profils;
create policy "profil_ajout" on public.profils for insert to authenticated
  with check (auth.uid() = user_id and espace in ('famille','auxiliaire'));
create policy "profil_maj" on public.profils for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id and espace in ('famille','auxiliaire'));
alter table public.profils add constraint profils_longueurs
  check (char_length(coalesce(prenom, '')) <= 60 and char_length(coalesce(nom, '')) <= 80);
