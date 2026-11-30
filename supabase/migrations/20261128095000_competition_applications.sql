create table public.competition_applications (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 200),
  edition text not null check (length(trim(edition)) between 1 and 40),
  status text not null default 'offen'
    check (status in ('offen', 'beworben', 'zusage', 'absage', 'zurueckgezogen')),
  deadline date,
  follow_up_at date,
  next_step text,
  announcement_url text,
  program text,
  possible_dates text,
  organizer_id uuid references public.organizers (id) on delete set null,
  venue_id uuid references public.venues (id) on delete set null
);

create unique index competition_applications_name_edition_unique
  on public.competition_applications (lower(trim(name)), lower(trim(edition)));

alter table public.competition_applications enable row level security;
revoke all on public.competition_applications from anon, authenticated;
grant select, insert, update on public.competition_applications to service_role;
