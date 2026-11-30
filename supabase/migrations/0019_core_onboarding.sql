-- Core onboarding: start date, digest hour and the member's time zone (Henri, 29 Nov 2026).

/* Where the member lives, so their digest and their week open at the hour they
 * chose in their own time. Null on 4.0, which runs on UK time. */
alter table profiles add column if not exists time_zone text;

/*
 * `start_programme` with the rules Henri set for Core bought on its own.
 *
 * - Everything is in the member's own time zone, checked against Postgres's list.
 * - The earliest start is tomorrow. A member who bought the printed journal
 *   starts no sooner than four days after buying, so the book arrives first.
 *   Their profile row is written by the checkout webhook, so `created_at` is
 *   the day they bought.
 * - The latest start is two weeks out.
 * - The digest lands at 7am, noon or 6pm, their time. Kit queues the first one
 *   a day ahead, so that first send must be at least a day away.
 * - A start cannot be moved once its first digest is queued (two days before),
 *   nor once it has begun, nor into the past.
 */
drop function if exists start_programme(date, int);

create or replace function start_programme(starts_on date, send_hour int, tz text default 'Europe/London')
  returns void
  language plpgsql
  security definer
  set search_path = public
as $$
declare
  today date;
  existing date;
  existing_hour int;
  existing_zone text;
  bought date;
  has_journal boolean;
  earliest date;
  first_send timestamptz;
begin
  if not exists (select 1 from pg_timezone_names where name = tz) then
    raise exception 'That time zone is not recognised';
  end if;

  if send_hour is null or send_hour not in (7, 12, 18) then
    raise exception 'Choose 7am, noon or 6pm for the digest';
  end if;

  select programme_start_date, digest_send_hour, coalesce(time_zone, 'Europe/London'),
         (created_at at time zone tz)::date, journal_ordered
    into existing, existing_hour, existing_zone, bought, has_journal
    from profiles where id = auth.uid();

  today := (now() at time zone tz)::date;

  if existing is not null
     and ((existing + make_interval(hours => coalesce(existing_hour, 7))) at time zone existing_zone) - interval '48 hours' <= now() then
    raise exception 'Your first digest is already queued, so the start date is fixed';
  end if;

  earliest := today + 1;
  if has_journal and bought + 4 > earliest then
    earliest := bought + 4;
  end if;

  if starts_on < earliest then
    raise exception 'The earliest start is %', to_char(earliest, 'FMDay FMDD FMMonth');
  end if;

  if starts_on > today + 14 then
    raise exception 'The latest start is two weeks from today';
  end if;

  first_send := (starts_on + make_interval(hours => send_hour)) at time zone tz;
  if first_send - interval '24 hours' < now() then
    raise exception 'That time is too soon for the first digest. Pick a later time or day';
  end if;

  update profiles
     set programme_start_date = starts_on,
         digest_send_hour = send_hour,
         time_zone = tz,
         onboarded_at = coalesce(onboarded_at, now())
   where id = auth.uid();
end;
$$;

grant execute on function start_programme(date, int, text) to authenticated;
