# IDS Alliance API

Public routes are localized as /id/ids and /en/ids; the internal route is /ids.

## Feedback
- GET /api/ids/feedback?page=1: returns the newest 10 public feedback messages and pagination metadata. An optional valid admin bearer token adds isAdmin: true; invalid or absent sessions never gain admin controls.
- POST /api/ids/feedback: public submission. JSON body: { name, server, message }. Name is trimmed and limited to 1–16 characters; server must be 1–3 digits in the range 1–999; message is trimmed and limited to 1–1,000 characters.
- DELETE /api/ids/feedback: admin-only. Requires a verified Supabase bearer token and JSON body { id }. The UI asks for confirmation before sending the request.

## Storage and security
- Records are stored in public.df_ids_feedback; browser roles have no direct table privileges and RLS is enabled.
- Reads, inserts, and deletes are mediated by server routes using the server-only Supabase service-role client.
- Submission calls create_df_ids_feedback, which atomically applies a 60-second cooldown per normalized name/server pair. No IP address is collected or stored.
- All endpoint responses are private, no-store. Public message content is rendered as text, never HTML.
- The admin delete route calls the existing verifyAdmin() for every request. UI visibility is not an authorization boundary.

## Roster data
The first page release contains only member names visible in the supplied game screenshot. Other rank rosters are left unpopulated until verified member details are supplied. No live game API or synchronization is implied.


## Weekly event calendar

- GET /api/ids/events?from=<ISO>&to=<ISO>: public weekly calendar feed. The date range must be valid and no longer than eight days. Response contains the seven fixed event types, their schedule metadata, and occurrences expanded for the requested range. A valid verified admin bearer session adds isAdmin=true. If the dedicated table migration has not yet been applied, storageReady=false is returned and admin edit controls remain hidden.
- POST /api/ids/events: verified Admin only. JSON body: { event_type, start_date, end_date, time, timezone, recurrence }. Allowed event types: frankenstein_r1, frankenstein_r2, zombie_siege_r1, zombie_siege_r2, bgb, capital_war, svs. Allowed timezone values are wib and server. Allowed recurrence values are none, weekly, biweekly. A single schedule is maintained per event type.
- DELETE /api/ids/events: verified Admin only. JSON body: { event_type }. Removes that event type's schedule.
- Event dates are entered and rendered in the visitor's selected calendar zone. Indonesia uses Asia/Jakarta (UTC+7); English uses the fixed game server zone UTC-2, nine hours behind WIB. Stored values are absolute timestamptz instants. The UI labels event times as WIB or Server Time according to locale.
- Zombie Siege Round 1 and Round 2 default to a biweekly recurrence; administrators may adjust recurrence in the editor. Event bars can span multiple calendar dates through start_date/end_date.
- Storage: public.df_ids_event_schedules. RLS enabled, no direct anon/authenticated table privileges, and all reads/writes are mediated by server routes using the server-only service-role client. Admin actor and timestamps are recorded on each schedule row.
- The SQL migration is additive and is committed at supabase/migrations/20261130040427_create_df_ids_event_schedules.sql. It has not been applied to production because production schema changes require separate owner approval.


## Multi-alliance roster and quick attendance foundation

- The additive schema migration `20261130150000_create_multi_alliance_attendance_points.sql` defines shared server, alliance, member, event, occurrence, attendance, and point-ledger tables. The first seeded tenant is IDS on Darkwar Survival Server 278. No member names or attendance records are seeded.
- Each member belongs to one alliance in the current model. In-game rank is constrained to R1–R5. Historical alliance transfers are intentionally out of scope.
- Event attendance is marked by an authorized administrator from the existing roster; members do not self-register for attendance.
- One attendance row is allowed per member per event occurrence. `df_set_event_attendance` atomically upserts attendance and its associated point-ledger entry; marking absent removes the linked award, preventing duplicate or stale points.
- Member totals are derived from `df_member_point_transactions`; the client sorts members by rank and then descending total points. A separate all-ranks leaderboard is deferred.
- `GET /api/ids/manage?occurrence_id=<UUID>` is admin-only and returns IDS roster, event definitions, recent occurrences, totals, and attendance for the selected occurrence.
- `POST /api/ids/manage` is admin-only. Supported actions: `create_member`, `update_member`, `create_occurrence`, and `mark_attendance`. All database access uses the server-only service-role client after `verifyAdmin()`.
- BGB event configuration is seeded as metadata: voting Monday/Tuesday at server times 02:00, 10:00, 19:00; team registration Wednesday/Thursday; closes Friday; event Sunday; each team supports 20 main and 10 reserve slots. Dedicated voting/team-assignment UI is a later implementation step.
- RLS is enabled on every new table; browser roles have no direct table privileges. The attendance RPC is executable only by `service_role`.
- Production database migration is not applied yet. The migration is committed to source; production schema approval remains a separate gate. The IDS admin panel stays unavailable until the schema is present.
