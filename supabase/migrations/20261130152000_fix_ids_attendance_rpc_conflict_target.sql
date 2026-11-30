create or replace function public.df_set_event_attendance(
  p_occurrence_id uuid,
  p_member_id uuid,
  p_present boolean,
  p_points integer,
  p_actor uuid
)
returns table(attendance_id uuid, attendance_status text, points_delta integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attendance_id uuid;
  v_alliance_id uuid;
  v_status text;
  v_delta integer;
begin
  if p_points < 0 or p_points > 100000 then
    raise exception 'Invalid point amount';
  end if;

  select a.id into v_alliance_id
  from public.df_event_occurrences o
  join public.df_alliance_events e on e.id = o.event_id
  join public.df_alliances a on a.id = e.alliance_id
  join public.df_alliance_members m on m.alliance_id = a.id and m.id = p_member_id
  where o.id = p_occurrence_id;

  if v_alliance_id is null then
    raise exception 'Occurrence/member mismatch';
  end if;

  insert into public.df_event_attendance
    (occurrence_id, member_id, attendance_status, points_awarded, marked_by, marked_at)
  values
    (p_occurrence_id, p_member_id, case when p_present then 'present' else 'absent' end,
     case when p_present then p_points else 0 end, p_actor, now())
  on conflict (occurrence_id, member_id) do update
    set attendance_status = excluded.attendance_status,
        points_awarded = excluded.points_awarded,
        marked_by = excluded.marked_by,
        marked_at = now()
  returning id, df_event_attendance.attendance_status into v_attendance_id, v_status;

  v_delta := case when p_present then p_points else 0 end;

  if p_present and p_points > 0 then
    insert into public.df_member_point_transactions
      (alliance_id, member_id, attendance_id, points_delta, reason, created_by)
    values (v_alliance_id, p_member_id, v_attendance_id, p_points, 'Event attendance', p_actor)
    on conflict on constraint df_member_point_transactions_attendance_id_key do update
      set points_delta = excluded.points_delta,
          reason = excluded.reason,
          created_by = excluded.created_by;
  else
    delete from public.df_member_point_transactions
    where df_member_point_transactions.attendance_id = v_attendance_id;
  end if;

  return query select v_attendance_id, v_status, v_delta;
end;
$$;

revoke all on function public.df_set_event_attendance(uuid,uuid,boolean,integer,uuid) from public, anon, authenticated;
grant execute on function public.df_set_event_attendance(uuid,uuid,boolean,integer,uuid) to service_role;