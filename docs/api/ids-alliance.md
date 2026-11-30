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
