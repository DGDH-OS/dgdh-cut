-- DGDH CUT: "Bekijk als klant" (22-11-2026). Alleen-lezen pad voor DGDH-staff naar de CUT-weergave van een client/owned-org.
-- De beslissing (staff + aal2 + doelorg client/owned) neemt de server met suite.can_view_as(org) onder de JWT van de gebruiker.
-- Deze functies leveren daarna alleen de orgnaam/het recht en schrijven het auditspoor; er komt nooit een member- of workspace-rij bij.
-- Beide herhalen de grens (nooit een dgdh-org) en zijn alleen voor service_role (zoals public.cut_workspaces). Additief en idempotent.
-- Rollback: drop function public.cut_view_as_org(uuid), public.cut_log_view_as_open(uuid, uuid, text);
create or replace function public.cut_view_as_org(p_org uuid)
returns table (organization_id uuid, name text, slug text, type text, entitled boolean)
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, o.slug, o.type,
    (o.type = 'owned') or exists (
      select 1 from suite.entitlements e
      where e.organization_id = o.id and e.app_slug = 'cut'
        and e.status in ('active', 'trialing')
        and (e.expires_at is null or e.expires_at > now())
    )
  from suite.organizations o
  where o.id = p_org and o.type in ('client', 'owned');
$$;

create or replace function public.cut_log_view_as_open(p_actor uuid, p_org uuid, p_host text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if not exists (
    select 1 from suite.organization_members m join suite.organizations o on o.id = m.organization_id
    where m.user_id = p_actor and o.type = 'dgdh'
  ) then raise exception 'actor is geen dgdh-staff'; end if;
  select o.name into v_name from suite.organizations o where o.id = p_org and o.type in ('client', 'owned');
  if v_name is null then raise exception 'organisatie niet bekijkbaar'; end if;
  if exists (
    select 1 from suite.view_as_audit a
    where a.actor_id = p_actor and a.organization_id = p_org and a.action = 'open'
      and a.detail = left(p_host, 200) and a.created_at > now() - interval '5 minutes'
  ) then return; end if;
  insert into suite.view_as_audit (actor_id, organization_id, organization_name, action, detail)
  values (p_actor, p_org, v_name, 'open', left(p_host, 200));
end $$;

revoke all on function public.cut_view_as_org(uuid), public.cut_log_view_as_open(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.cut_view_as_org(uuid), public.cut_log_view_as_open(uuid, uuid, text) to service_role;
