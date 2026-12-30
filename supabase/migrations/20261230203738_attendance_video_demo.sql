-- Persistent, server-authoritative attendance workflow for the isolated video demo.
-- It reuses attendance, device_scan_events, entry_holds, entry_decisions and
-- entry_decision_events. No sensor template bytes or images are stored here.

create table public.video_demo_state (
  demo_id text primary key check (demo_id = 'SMART_SCHOOL_TEST_VIDEO_DEMO'),
  class_id text not null references public.classes(class_id) on delete restrict,
  device_id text not null references public.registered_devices(device_id) on delete restrict,
  lesson_id text not null references public.lessons(lesson_id) on delete restrict,
  yasser_student_id text not null references public.students(student_id) on delete restrict,
  previous_occurrence_id text not null references public.lesson_occurrences(occurrence_id) on delete restrict,
  current_occurrence_id text not null references public.lesson_occurrences(occurrence_id) on delete restrict,
  previous_date date not null,
  demo_current_date date not null,
  reset_at timestamptz not null,
  reset_by uuid not null references public.profiles(id) on delete restrict,
  check (previous_date < demo_current_date),
  check (device_id = 'SMART-SCHOOL-TEST-DEVICE-01'),
  check (class_id = 'TEST-CLASS-01'),
  check (lesson_id = 'TEST-LESSON-VIDEO'),
  check (yasser_student_id = 'TEST-STUDENT-YASSER')
);

alter table public.video_demo_state enable row level security;
revoke all on public.video_demo_state from public, anon, authenticated;
grant select on public.video_demo_state to authenticated;
drop policy if exists video_demo_state_role_read on public.video_demo_state;
create policy video_demo_state_role_read on public.video_demo_state
  for select to authenticated
  using ((select private.is_direction()) or (select private.teaches_class(class_id))
    or (select private.is_parent_of(yasser_student_id)));

-- Directors can inspect only the scan history for this TEST device. Teachers
-- and parents continue to read attendance through the existing scoped policies.
grant select on public.device_scan_events to authenticated;
drop policy if exists video_demo_scan_role_read on public.device_scan_events;
drop policy if exists video_demo_scan_direction_read on public.device_scan_events;
create policy video_demo_scan_role_read on public.device_scan_events
  for select to authenticated
  using (device_id = 'SMART-SCHOOL-TEST-DEVICE-01' and
    ((select private.is_direction()) or (select private.teaches_class('TEST-CLASS-01'))));

grant select, insert, update, delete on public.video_demo_state to service_role;
grant select, insert, update, delete on public.device_scan_events to service_role;
grant select, insert, update, delete on public.attendance to service_role;
grant select, insert, update, delete on public.lesson_occurrences to service_role;
grant select, insert, update, delete on public.entry_holds, public.entry_decisions,
  public.entry_decision_events, public.attendance_authorizations, public.attendance_corrections,
  public.audit_log to service_role;

create or replace function public.service_reset_video_demo(p_actor_user_id uuid, p_confirmed boolean)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_id uuid;
  state_row public.video_demo_state%rowtype;
  lesson_row public.lessons%rowtype;
  mohamed public.students%rowtype;
  yasser public.students%rowtype;
  device_row public.registered_devices%rowtype;
  demo_date date := timezone('Africa/Casablanca', pg_catalog.clock_timestamp())::date;
  previous_date date;
  previous_id text;
  current_id text;
  old_previous_id text;
  old_current_id text;
  previous_start timestamptz;
  previous_end timestamptz;
  current_start timestamptz;
  current_end timestamptz;
  now_at timestamptz := pg_catalog.clock_timestamp();
begin
  if p_confirmed is distinct from true then
    raise exception 'Explicit TEST demo reset confirmation is required' using errcode = '42501';
  end if;
  select p.id into actor_id from public.profiles p
    where p.id = p_actor_user_id and p.role = 'DIRECTION' and p.status = 'ACTIVE';
  if actor_id is null then raise exception 'Active Direction account required' using errcode = '42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(1935897196, 2);

  select * into device_row from public.registered_devices d
    where d.device_id = 'SMART-SCHOOL-TEST-DEVICE-01' and d.class_id = 'TEST-CLASS-01'
      and d.active and d.revoked_at is null;
  if not found then raise exception 'TEST device is not registered for TEST-CLASS-01' using errcode = '23503'; end if;
  select * into lesson_row from public.lessons l
    where l.lesson_id = 'TEST-LESSON-VIDEO' and l.class_id = 'TEST-CLASS-01'
      and not l.is_active;
  if not found then raise exception 'Inactive TEST video lesson fixture is missing' using errcode = '23503'; end if;
  select * into mohamed from public.students s
    where s.student_id = 'TEST-STUDENT-MOHAMED-AMINE' and s.class_id = 'TEST-CLASS-01' and s.status = 'Actif';
  select * into yasser from public.students s
    where s.student_id = 'TEST-STUDENT-YASSER' and s.class_id = 'TEST-CLASS-01' and s.status = 'Actif';
  if mohamed.student_id is null or yasser.student_id is null then
    raise exception 'The exact two TEST students are required' using errcode = '23503';
  end if;

  select * into state_row from public.video_demo_state
    where demo_id = 'SMART_SCHOOL_TEST_VIDEO_DEMO' for update;
  if found then
    if state_row.class_id <> 'TEST-CLASS-01' or state_row.device_id <> 'SMART-SCHOOL-TEST-DEVICE-01'
      or state_row.lesson_id <> 'TEST-LESSON-VIDEO' or state_row.yasser_student_id <> 'TEST-STUDENT-YASSER' then
      raise exception 'Existing demo state does not match the isolated TEST scope' using errcode = '42501';
    end if;
    if exists(select 1 from public.absence_explanations e
      where e.attendance_id in ('ATT-TEST-VIDEO-PREV-MOHAMED','ATT-TEST-VIDEO-PREV-YASSER',
        'ATT-TEST-VIDEO-CURRENT-MOHAMED','ATT-TEST-VIDEO-CURRENT-YASSER')) then
      raise exception 'Resolve the demo absence explanation before resetting its attendance fixture' using errcode = '23503';
    end if;
    old_previous_id := state_row.previous_occurrence_id;
    old_current_id := state_row.current_occurrence_id;
    delete from public.device_scan_events e where e.device_id = state_row.device_id
      and e.occurrence_id in (old_previous_id, old_current_id);
    delete from public.attendance_authorizations z where z.attendance_id in (
      'ATT-TEST-VIDEO-CURRENT-MOHAMED','ATT-TEST-VIDEO-CURRENT-YASSER');
    delete from public.entry_decision_events ev where ev.decision_id in (
      select d.decision_id from public.entry_decisions d
      where d.absence_attendance_id = 'ATT-TEST-VIDEO-PREV-YASSER');
    delete from public.entry_decisions d where d.absence_attendance_id = 'ATT-TEST-VIDEO-PREV-YASSER';
    delete from public.entry_holds h where h.absence_attendance_id = 'ATT-TEST-VIDEO-PREV-YASSER';
    delete from public.attendance_corrections c where c.attendance_id in (
      'ATT-TEST-VIDEO-PREV-MOHAMED','ATT-TEST-VIDEO-PREV-YASSER',
      'ATT-TEST-VIDEO-CURRENT-MOHAMED','ATT-TEST-VIDEO-CURRENT-YASSER');
    delete from public.attendance a where a.attendance_id in (
      'ATT-TEST-VIDEO-PREV-MOHAMED','ATT-TEST-VIDEO-PREV-YASSER',
      'ATT-TEST-VIDEO-CURRENT-MOHAMED','ATT-TEST-VIDEO-CURRENT-YASSER')
      and a.student_id in ('TEST-STUDENT-MOHAMED-AMINE','TEST-STUDENT-YASSER');
    delete from public.video_demo_state where demo_id = 'SMART_SCHOOL_TEST_VIDEO_DEMO';
    delete from public.lesson_occurrences o where o.occurrence_id in (old_previous_id, old_current_id)
      and o.lesson_id = 'TEST-LESSON-VIDEO';
  elsif exists(select 1 from public.attendance a where a.attendance_id in (
      'ATT-TEST-VIDEO-PREV-MOHAMED','ATT-TEST-VIDEO-PREV-YASSER',
      'ATT-TEST-VIDEO-CURRENT-MOHAMED','ATT-TEST-VIDEO-CURRENT-YASSER')) then
    raise exception 'Unregistered demo attendance fixtures already exist; refusing to replace them' using errcode = '23505';
  end if;

  previous_date := demo_date - 1;
  previous_id := 'TEST-VIDEO-PREVIOUS-' || to_char(previous_date, 'YYYYMMDD');
  current_id := 'TEST-VIDEO-CURRENT-' || to_char(demo_date, 'YYYYMMDD');
  if exists(select 1 from public.lesson_occurrences o
    where o.occurrence_id in (previous_id,current_id) or
      (o.lesson_id = 'TEST-LESSON-VIDEO' and o.lesson_date in (previous_date,demo_date))) then
    raise exception 'Unregistered demo lesson occurrences already exist; refusing to replace them' using errcode = '23505';
  end if;
  previous_start := (previous_date + lesson_row.start_time::time) at time zone 'Africa/Casablanca';
  previous_end := (previous_date + lesson_row.end_time::time) at time zone 'Africa/Casablanca';
  current_start := (demo_date + lesson_row.start_time::time) at time zone 'Africa/Casablanca';
  current_end := (demo_date + lesson_row.end_time::time) at time zone 'Africa/Casablanca';

  insert into public.lesson_occurrences(occurrence_id, lesson_id, lesson_date, starts_at, ends_at)
    values(previous_id, lesson_row.lesson_id, previous_date, previous_start, previous_end);
  insert into public.lesson_occurrences(occurrence_id, lesson_id, lesson_date, starts_at, ends_at)
    values(current_id, lesson_row.lesson_id, demo_date, current_start, current_end);

  insert into public.attendance(attendance_id, occurrence_id, lesson_id, lesson_date, day, slot_code,
    class_id, student_id, massar_id, student_name, teacher_id, teacher_name, subject_name,
    status, access_status, recorded_at, provenance)
  values
    ('ATT-TEST-VIDEO-PREV-MOHAMED', previous_id, lesson_row.lesson_id, previous_date, lesson_row.day,
      lesson_row.slot_code, lesson_row.class_id, mohamed.student_id, mohamed.massar_id, mohamed.full_name,
      lesson_row.teacher_id, lesson_row.teacher_name, lesson_row.subject_name, 'PRESENT',
      'VIDEO_DEMO_FIXTURE', previous_end, 'VIDEO_DEMO_FIXTURE'),
    ('ATT-TEST-VIDEO-PREV-YASSER', previous_id, lesson_row.lesson_id, previous_date, lesson_row.day,
      lesson_row.slot_code, lesson_row.class_id, yasser.student_id, yasser.massar_id, yasser.full_name,
      lesson_row.teacher_id, lesson_row.teacher_name, lesson_row.subject_name, 'ABSENT',
      'VIDEO_DEMO_FIXTURE', previous_end, 'VIDEO_DEMO_FIXTURE'),
    ('ATT-TEST-VIDEO-CURRENT-MOHAMED', current_id, lesson_row.lesson_id, demo_date, lesson_row.day,
      lesson_row.slot_code, lesson_row.class_id, mohamed.student_id, mohamed.massar_id, mohamed.full_name,
      lesson_row.teacher_id, lesson_row.teacher_name, lesson_row.subject_name, 'NOT_RECORDED',
      null, null, 'VIDEO_DEMO_FIXTURE'),
    ('ATT-TEST-VIDEO-CURRENT-YASSER', current_id, lesson_row.lesson_id, demo_date, lesson_row.day,
      lesson_row.slot_code, lesson_row.class_id, yasser.student_id, yasser.massar_id, yasser.full_name,
      lesson_row.teacher_id, lesson_row.teacher_name, lesson_row.subject_name, 'ABSENT',
      'VIDEO_DEMO_FIXTURE', null, 'VIDEO_DEMO_FIXTURE');

  insert into public.video_demo_state(demo_id, class_id, device_id, lesson_id, yasser_student_id,
    previous_occurrence_id, current_occurrence_id, previous_date, demo_current_date, reset_at, reset_by)
  values('SMART_SCHOOL_TEST_VIDEO_DEMO', 'TEST-CLASS-01', device_row.device_id, lesson_row.lesson_id,
    yasser.student_id, previous_id, current_id, previous_date, demo_date, now_at, actor_id);

  insert into public.entry_holds(hold_id, student_id, absence_attendance_id, status, created_at)
  values('HOLD-TEST-VIDEO-YASSER', yasser.student_id, 'ATT-TEST-VIDEO-PREV-YASSER', 'ACTIVE', now_at);

  insert into public.audit_log(event_id, actor_user_id, action, entity_type, entity_id, created_at)
  values(gen_random_uuid()::text, actor_id, 'VIDEO_DEMO_RESET', 'video_demo_state',
    'SMART_SCHOOL_TEST_VIDEO_DEMO', now_at);
  return jsonb_build_object('status', 'RESET', 'previous_date', previous_date,
    'current_date', demo_date, 'reset_at', now_at);
end;
$$;
revoke all on function public.service_reset_video_demo(uuid, boolean) from public, anon, authenticated;
grant execute on function public.service_reset_video_demo(uuid, boolean) to service_role;

create or replace function public.service_authorize_video_demo_entry(p_actor_user_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  actor_id uuid;
  state_row public.video_demo_state%rowtype;
  decision public.entry_decisions%rowtype;
  now_at timestamptz := pg_catalog.clock_timestamp();
begin
  select p.id into actor_id from public.profiles p
    where p.id = p_actor_user_id and p.role = 'DIRECTION' and p.status = 'ACTIVE';
  if actor_id is null then raise exception 'Active Direction account required' using errcode = '42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(1935897196, 2);
  select * into state_row from public.video_demo_state
    where demo_id = 'SMART_SCHOOL_TEST_VIDEO_DEMO' for update;
  if not found then raise exception 'Video demo is not initialized' using errcode = 'P0002'; end if;
  if state_row.device_id <> 'SMART-SCHOOL-TEST-DEVICE-01' or state_row.class_id <> 'TEST-CLASS-01'
    or state_row.yasser_student_id <> 'TEST-STUDENT-YASSER' then
    raise exception 'Video demo state is outside the isolated TEST scope' using errcode = '42501';
  end if;
  if not exists(select 1 from public.device_scan_events e
    where e.device_id = state_row.device_id and e.occurrence_id = state_row.current_occurrence_id
      and e.student_id = state_row.yasser_student_id and e.result = 'REVIEW_REQUIRED'
      and e.response_payload->>'message_key' = 'DENIED_REQUIRES_DIRECTOR') then
    raise exception 'A denied Yasser fingerprint scan is required before authorization' using errcode = '42501';
  end if;
  if exists(select 1 from public.attendance a where a.attendance_id = 'ATT-TEST-VIDEO-CURRENT-YASSER'
    and a.occurrence_id = state_row.current_occurrence_id and a.status = 'PRESENT') then
    raise exception 'Yasser is already recorded present for the current demo session' using errcode = '23505';
  end if;
  select * into decision from public.entry_decisions d
    where d.absence_attendance_id = 'ATT-TEST-VIDEO-PREV-YASSER'
      and d.student_id = state_row.yasser_student_id and d.class_id = state_row.class_id
    order by d.decided_at desc nulls first, d.decision_id limit 1 for update;
  if not found then raise exception 'TEST return decision is missing' using errcode = 'P0002'; end if;
  if decision.status = 'AUTORISEE' and decision.authorized_lesson_id = state_row.lesson_id
    and decision.authorized_lesson_date = state_row.demo_current_date
    and not exists(select 1 from public.attendance_authorizations z
      where z.decision_id = decision.decision_id) then
    return jsonb_build_object('status', 'AUTHORIZED_PENDING_SCAN', 'decision_id', decision.decision_id);
  end if;
  if decision.status <> 'EN_ATTENTE' then
    raise exception 'The TEST authorization request is no longer pending' using errcode = '23505';
  end if;
  update public.entry_decisions set status = 'AUTORISEE', direction_decision = 'AUTORISEE',
    authorized_lesson_id = state_row.lesson_id, authorized_lesson_date = state_row.demo_current_date,
    authorized_by = actor_id, decided_at = now_at,
    reason = 'Autorisation TEST vidéo; présence en attente d’un nouveau scan AS608.'
    where decision_id = decision.decision_id;
  insert into public.entry_decision_events(event_id, decision_id, action, reason, actor_user_id,
    authorized_lesson_id, authorized_lesson_date, created_at, source)
  values(gen_random_uuid()::text, decision.decision_id, 'AUTORISEE',
    'Autorisation TEST; le passage attend le prochain scan par empreinte.', actor_id,
    state_row.lesson_id, state_row.demo_current_date, now_at, 'VIDEO_DEMO');
  insert into public.audit_log(event_id, actor_user_id, action, entity_type, entity_id, created_at)
  values(gen_random_uuid()::text, actor_id, 'VIDEO_DEMO_ENTRY_AUTHORIZED', 'entry_decision',
    decision.decision_id, now_at);
  return jsonb_build_object('status', 'AUTHORIZED_PENDING_SCAN', 'decision_id', decision.decision_id,
    'authorized_at', now_at);
end;
$$;
revoke all on function public.service_authorize_video_demo_entry(uuid) from public, anon, authenticated;
grant execute on function public.service_authorize_video_demo_entry(uuid) to service_role;

create or replace function public.service_submit_video_demo_attendance(
  p_auth_user_id uuid,
  p_device_id text,
  p_template_id smallint,
  p_event_id uuid,
  p_scanned_at timestamptz,
  p_configuration_version uuid
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  state_row public.video_demo_state%rowtype;
  device_row public.registered_devices%rowtype;
  mapping_row public.fingerprint_template_mappings%rowtype;
  previous_event public.device_scan_events%rowtype;
  student_row public.students%rowtype;
  attendance_row public.attendance%rowtype;
  decision_row public.entry_decisions%rowtype;
  previous_status text := 'UNKNOWN';
  result_code text := 'REJECTED';
  message_key text := 'SERVICE_UNAVAILABLE';
  access_review boolean := false;
  now_at timestamptz := pg_catalog.clock_timestamp();
  response jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock(1935897196, 2);
  select * into state_row from public.video_demo_state
    where demo_id = 'SMART_SCHOOL_TEST_VIDEO_DEMO' for update;
  if not found then raise exception 'Video demo is not initialized' using errcode = 'P0002'; end if;
  if p_device_id <> state_row.device_id or p_device_id <> 'SMART-SCHOOL-TEST-DEVICE-01'
    or p_template_id is null or p_template_id not between 1 and 127 or p_event_id is null
    or p_configuration_version is null or p_scanned_at is null then
    raise exception 'Invalid TEST device scan' using errcode = '22023';
  end if;
  select * into device_row from public.registered_devices d
    where d.device_id = p_device_id and d.auth_user_id = p_auth_user_id
      and d.active and d.revoked_at is null for update;
  if not found then raise exception 'TEST device is not authorized' using errcode = '42501'; end if;
  if not device_row.attendance_enabled then raise exception 'TEST device attendance is disabled' using errcode = '42501'; end if;
  if device_row.class_id <> state_row.class_id then raise exception 'TEST device class changed' using errcode = '42501'; end if;
  if device_row.configuration_version is distinct from p_configuration_version then
    return jsonb_build_object('result','REVIEW_REQUIRED','message_key','CONFIGURATION_CHANGED_REVIEW',
      'event_id',p_event_id,'durably_recorded',false,'permanent_error',true);
  end if;
  if p_scanned_at > now_at + interval '30 seconds' or p_scanned_at < now_at - interval '5 minutes' then
    raise exception 'TEST scan time is outside the allowed window' using errcode = '22023';
  end if;
  select * into mapping_row from public.fingerprint_template_mappings m
    where m.device_id = p_device_id and m.template_id = p_template_id and m.active and m.revoked_at is null;
  select * into student_row from public.students s
    where s.student_id = mapping_row.student_id and s.class_id = state_row.class_id and s.status = 'Actif';

  select * into previous_event from public.device_scan_events e
    where e.device_id = p_device_id and e.event_id = p_event_id::text for update;
  if found then
    if previous_event.response_payload is not null then return previous_event.response_payload; end if;
    raise exception 'TEST event is already processing' using errcode = '40001';
  end if;

  insert into public.device_scan_events(event_id, device_id, card_uid, student_id, occurrence_id,
    template_id, scanned_at, configuration_version, received_at, result)
  values(p_event_id::text, p_device_id, 'FP:' || p_template_id::text,
    case when student_row.student_id in ('TEST-STUDENT-MOHAMED-AMINE','TEST-STUDENT-YASSER') then student_row.student_id else null end,
    state_row.current_occurrence_id, p_template_id, p_scanned_at, p_configuration_version, now_at, 'PROCESSING');

  if mapping_row.student_id is null or student_row.student_id is null
    or student_row.student_id not in ('TEST-STUDENT-MOHAMED-AMINE','TEST-STUDENT-YASSER') then
    result_code := 'REJECTED'; message_key := 'UNKNOWN_TEMPLATE';
  else
    select coalesce((select c.corrected_status from public.attendance_corrections c
      where c.attendance_id = a.attendance_id order by c.corrected_at desc, c.correction_id desc limit 1), a.status)
      into previous_status from public.attendance a
      where a.occurrence_id = state_row.previous_occurrence_id and a.student_id = student_row.student_id;
    if previous_status is null then previous_status := 'UNKNOWN'; end if;
    select * into attendance_row from public.attendance a
      where a.occurrence_id = state_row.current_occurrence_id and a.student_id = student_row.student_id for update;
    if not found then
      result_code := 'REJECTED'; message_key := 'DEMO_ATTENDANCE_NOT_INITIALIZED';
    elsif attendance_row.status = 'PRESENT' then
      result_code := 'ALREADY_RECORDED'; message_key := 'ALREADY_RECORDED';
    elsif student_row.student_id = 'TEST-STUDENT-MOHAMED-AMINE' then
      if attendance_row.status <> 'NOT_RECORDED' then
        result_code := 'REJECTED'; message_key := 'MOHAMED_NOT_PENDING';
      else
        update public.attendance set status = 'PRESENT', access_status = 'AUTORISE',
          recorded_at = now_at, provenance = 'DEVICE_SUPABASE'
          where attendance_id = attendance_row.attendance_id and status = 'NOT_RECORDED';
        result_code := 'CONFIRMED'; message_key := 'ATTENDANCE_CONFIRMED';
      end if;
    else
      if attendance_row.status <> 'ABSENT' then
        result_code := 'REJECTED'; message_key := 'YASSER_NOT_ABSENT';
      else
        select * into decision_row from public.entry_decisions d
          where d.absence_attendance_id = 'ATT-TEST-VIDEO-PREV-YASSER'
            and d.student_id = student_row.student_id and d.class_id = state_row.class_id
            and d.status = 'AUTORISEE' and d.authorized_lesson_id = state_row.lesson_id
            and d.authorized_lesson_date = state_row.demo_current_date and d.authorized_by is not null
            and d.decided_at <= p_scanned_at
            and not exists(select 1 from public.attendance_authorizations z where z.decision_id = d.decision_id)
          order by d.decided_at desc, d.decision_id limit 1 for update;
        if not found then
          result_code := 'REVIEW_REQUIRED'; message_key := 'DENIED_REQUIRES_DIRECTOR'; access_review := true;
        else
          update public.attendance set status = 'PRESENT', access_status = 'AUTORISE_POUR_CETTE_SEANCE',
            recorded_at = now_at, provenance = 'DEVICE_SUPABASE'
            where attendance_id = attendance_row.attendance_id and status = 'ABSENT';
          insert into public.attendance_authorizations(attendance_id, decision_id, approved_by, approved_at)
            values(attendance_row.attendance_id, decision_row.decision_id, decision_row.authorized_by, decision_row.decided_at);
          update public.entry_holds set status = 'CLOSED', closed_at = now_at,
            closed_by = decision_row.authorized_by, close_reason = 'Présence TEST confirmée par le terminal AS608'
            where absence_attendance_id = 'ATT-TEST-VIDEO-PREV-YASSER' and status = 'ACTIVE';
          insert into public.entry_decision_events(event_id, decision_id, action, reason, actor_user_id,
            authorized_lesson_id, authorized_lesson_date, created_at, source)
          values(gen_random_uuid()::text, decision_row.decision_id, 'RETOUR_EFFECTUE',
            'Présence confirmée par scan AS608 après autorisation Direction.', null,
            state_row.lesson_id, state_row.demo_current_date, now_at, 'VIDEO_DEMO');
          insert into public.audit_log(event_id, actor_user_id, action, entity_type, entity_id, created_at)
          values(gen_random_uuid()::text, null, 'VIDEO_DEMO_ENTRY_GRANTED', 'attendance',
            attendance_row.attendance_id, now_at);
          result_code := 'CONFIRMED'; message_key := 'ENTRY_GRANTED';
        end if;
      end if;
    end if;
  end if;

  response := jsonb_build_object('result', result_code, 'message_key', message_key,
    'event_id', p_event_id, 'durably_recorded', true, 'attendance_id', attendance_row.attendance_id,
    'previous_status', previous_status, 'access_review', access_review,
    'configuration_version', device_row.configuration_version,
    'server_epoch', floor(extract(epoch from now_at))::bigint);
  update public.device_scan_events set student_id = student_row.student_id,
    attendance_id = attendance_row.attendance_id, previous_session_status = previous_status,
    result = result_code, response_payload = response
    where device_id = p_device_id and event_id = p_event_id::text;
  if result_code in ('CONFIRMED','REVIEW_REQUIRED') then
    insert into public.audit_log(event_id, actor_user_id, action, entity_type, entity_id, created_at)
    values(gen_random_uuid()::text, null, case when result_code = 'CONFIRMED'
      then 'VIDEO_DEMO_DEVICE_ATTENDANCE' else 'VIDEO_DEMO_ENTRY_DENIED' end,
      'device_scan_event', p_event_id::text, now_at);
  end if;
  return response;
end;
$$;
revoke all on function public.service_submit_video_demo_attendance(uuid,text,smallint,uuid,timestamptz,uuid)
  from public, anon, authenticated;
grant execute on function public.service_submit_video_demo_attendance(uuid,text,smallint,uuid,timestamptz,uuid)
  to service_role;

do $$
declare table_name text;
begin
  if exists(select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['video_demo_state','attendance','device_scan_events','entry_decisions','entry_decision_events'] loop
      if not exists(select 1 from pg_catalog.pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = table_name) then
        execute pg_catalog.format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end;
$$;
