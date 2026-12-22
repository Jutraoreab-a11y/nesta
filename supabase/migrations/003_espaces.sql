-- FOSTA : données réelles des espaces Famille, Auxiliaire et Admin.
-- Aucune donnée de santé : interdite ici tant que l'hébergement n'est pas certifié HDS.

create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profils where user_id = auth.uid() and espace = 'admin')
$$;

create policy "profil_lecture_admin" on public.profils for select to authenticated using (public.est_admin());

-- Besoin de la famille : un planning type par compte
create table public.demandes (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  prenom text not null check (char_length(prenom) between 1 and 60),
  ville text not null check (char_length(ville) between 1 and 80),
  adresse text not null check (char_length(adresse) between 1 and 200),
  plan jsonb not null check (jsonb_typeof(plan) = 'array' and jsonb_array_length(plan) = 7 and pg_column_size(plan) < 4000),
  apa numeric(8,2) not null default 0 check (apa between 0 and 10000),
  autre numeric(8,2) not null default 0 check (autre between 0 and 10000),
  statut text not null default 'brouillon' check (statut in ('brouillon','envoyee','acceptee','refusee')),
  maj_le timestamptz not null default now()
);

create table public.candidatures (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  prenom text not null check (char_length(prenom) between 1 and 60),
  ville text not null check (char_length(ville) between 1 and 80),
  diplome text not null default '' check (char_length(diplome) <= 120),
  experience text not null default '' check (char_length(experience) <= 800),
  disponibilites text not null default '' check (char_length(disponibilites) <= 300),
  statut text not null default 'en_attente' check (statut in ('en_attente','validee','refusee')),
  maj_le timestamptz not null default now()
);

create table public.interventions (
  id uuid primary key default gen_random_uuid(),
  famille_id uuid not null references auth.users(id) on delete cascade,
  aux_id uuid references auth.users(id) on delete set null,
  famille_prenom text not null default '',
  aux_prenom text not null default '',
  adresse text not null default '',
  debut timestamptz not null,
  fin timestamptz not null,
  debut_reel timestamptz,
  fin_reel timestamptz,
  statut text not null default 'prevue' check (statut in ('prevue','en_cours','terminee','annulee')),
  cree_le timestamptz not null default now(),
  check (fin > debut and fin - debut <= interval '12 hours')
);
create index interventions_famille on public.interventions (famille_id, debut);
create index interventions_aux on public.interventions (aux_id, debut);

-- Un fil de messages par compte, entre l'utilisateur et l'équipe FOSTA
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  compte_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  de_fosta boolean not null default false,
  texte text not null check (char_length(btrim(texte)) between 1 and 1000),
  cree_le timestamptz not null default now()
);
create index messages_compte on public.messages (compte_id, cree_le);

-- L'utilisateur ne choisit pas l'issue de sa demande ou de sa candidature
create or replace function public.garder_statut() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.maj_le := now();
  if public.est_admin() then return new; end if;
  if tg_table_name = 'candidatures' then
    new.statut := 'en_attente';
  elsif new.statut not in ('brouillon','envoyee') then
    new.statut := 'envoyee';
  end if;
  return new;
end $$;
create trigger demandes_statut before insert or update on public.demandes for each row execute function public.garder_statut();
create trigger candidatures_statut before insert or update on public.candidatures for each row execute function public.garder_statut();

-- Une intervention relie une demande acceptée et une candidature validée, sans chevauchement
create or replace function public.preparer_intervention() returns trigger
language plpgsql security definer set search_path = public as $$
declare d public.demandes; c public.candidatures;
begin
  select * into d from public.demandes where user_id = new.famille_id and statut = 'acceptee';
  if not found then raise exception 'La demande de cette famille n''est pas acceptée.' using errcode = 'P0001'; end if;
  select * into c from public.candidatures where user_id = new.aux_id and statut = 'validee' for update;
  if not found then raise exception 'La candidature de cette personne n''est pas validée.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.interventions i where i.aux_id = new.aux_id and i.statut <> 'annulee' and i.debut < new.fin and i.fin > new.debut) then
    raise exception 'Cette personne a déjà une intervention à ces heures.' using errcode = 'P0001';
  end if;
  new.famille_prenom := d.prenom; new.aux_prenom := c.prenom; new.adresse := d.adresse || ', ' || d.ville;
  new.statut := 'prevue'; new.debut_reel := null; new.fin_reel := null;
  return new;
end $$;
create trigger interventions_preparer before insert on public.interventions for each row execute function public.preparer_intervention();

-- Pointage : heure du serveur, seulement par la personne prévue
create or replace function public.pointer(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare i public.interventions;
begin
  select * into i from public.interventions where id = p_id and aux_id = auth.uid() for update;
  if not found then raise exception 'Intervention introuvable.' using errcode = 'P0001'; end if;
  if i.statut = 'prevue' then
    if now() < i.debut - interval '30 minutes' or now() > i.fin then
      raise exception 'Le pointage ouvre 30 minutes avant le début et ferme à l''heure de fin.' using errcode = 'P0001';
    end if;
    update public.interventions set statut = 'en_cours', debut_reel = now() where id = p_id;
    return 'en_cours';
  elsif i.statut = 'en_cours' then
    update public.interventions set statut = 'terminee', fin_reel = now() where id = p_id;
    return 'terminee';
  end if;
  raise exception 'Cette intervention est déjà close.' using errcode = 'P0001';
end $$;

-- Annulation par l'équipe, avant le début
create or replace function public.annuler_intervention(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.est_admin() then raise exception 'Accès refusé.' using errcode = '42501'; end if;
  update public.interventions set statut = 'annulee' where id = p_id and statut = 'prevue';
  if not found then raise exception 'Seule une intervention prévue peut être annulée.' using errcode = 'P0001'; end if;
end $$;

-- Droit à l'effacement
create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Accès refusé.' using errcode = '42501'; end if;
  update public.interventions set aux_prenom = '' where aux_id = auth.uid();
  delete from public.profils where user_id = auth.uid();
  delete from auth.users where id = auth.uid();
end $$;

alter table public.demandes enable row level security;
alter table public.candidatures enable row level security;
alter table public.interventions enable row level security;
alter table public.messages enable row level security;

create policy "demande_lecture" on public.demandes for select to authenticated using (auth.uid() = user_id or public.est_admin());
create policy "demande_ajout" on public.demandes for insert to authenticated with check (auth.uid() = user_id);
create policy "demande_maj" on public.demandes for update to authenticated using (auth.uid() = user_id or public.est_admin()) with check (auth.uid() = user_id or public.est_admin());
create policy "candidature_lecture" on public.candidatures for select to authenticated using (auth.uid() = user_id or public.est_admin());
create policy "candidature_ajout" on public.candidatures for insert to authenticated with check (auth.uid() = user_id);
create policy "candidature_maj" on public.candidatures for update to authenticated using (auth.uid() = user_id or public.est_admin()) with check (auth.uid() = user_id or public.est_admin());
create policy "intervention_lecture" on public.interventions for select to authenticated using (auth.uid() in (famille_id, aux_id) or public.est_admin());
create policy "intervention_ajout" on public.interventions for insert to authenticated with check (public.est_admin());
create policy "message_lecture" on public.messages for select to authenticated using (auth.uid() = compte_id or public.est_admin());
create policy "message_ajout" on public.messages for insert to authenticated
  with check ((auth.uid() = compte_id and not de_fosta) or (public.est_admin() and de_fosta));

revoke all on public.demandes, public.candidatures, public.interventions, public.messages from anon;
revoke all on function public.est_admin(), public.pointer(uuid), public.annuler_intervention(uuid), public.supprimer_mon_compte() from public, anon;
grant execute on function public.est_admin(), public.pointer(uuid), public.annuler_intervention(uuid), public.supprimer_mon_compte() to authenticated;
