begin;

alter table public.competition_applications
  add column acquisition_id uuid unique references public.acquisition (id) on delete set null;

create function public.transfer_competition_to_acquisition(competition_id uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  competition public.competition_applications%rowtype;
  target_id uuid;
begin
  select * into strict competition
  from public.competition_applications
  where id = competition_id
  for update;

  if competition.acquisition_id is not null then
    return competition.acquisition_id;
  end if;

  insert into public.acquisition (organizer_id, venue_id, program, status, priority, next_step, updated_at)
  values (
    competition.organizer_id,
    case when competition.organizer_id is null then competition.venue_id end,
    competition.program,
    'Neu',
    'Normal',
    competition.next_step,
    now()
  )
  returning id into target_id;

  update public.competition_applications
  set acquisition_id = target_id
  where id = competition_id;

  return target_id;
end;
$$;

revoke all on function public.transfer_competition_to_acquisition(uuid) from public, anon, authenticated;
grant execute on function public.transfer_competition_to_acquisition(uuid) to service_role;

insert into public.competition_applications (name, edition, status, announcement_url, next_step, possible_dates)
select
  '42. St. Ingberter Pfanne', '2027', 'offen', 'https://www.st-ingbert.de',
  'Ausschreibung und Bewerbungsfrist anfragen',
  E'04.09.2027 – Wettbewerbsabend 1\n05.09.2027 – Wettbewerbsabend 2\n07.09.2027 – Wettbewerbsabend 3\n08.09.2027 – Wettbewerbsabend 4\n10.09.2027 – Gala und Preisverleihung'
where not exists (
  select 1 from public.competition_applications
  where lower(trim(name)) in ('st. ingberter pfanne', '42. st. ingberter pfanne')
    and trim(edition) = '2027'
)
on conflict do nothing;

commit;
