# Saved Reference Photo history

Only saved Reference Photos receive durable associations. `messages.reference_photo_id` is a nullable UUID; old messages remain NULL. Only assistant messages can have an association. A composite foreign key enforces photo/profile matching, and deletion sets the association to NULL without deleting message text. A standalone photo foreign key also covers messages orphaned by the existing profile deletion behavior; its existence check is deferred to allow the existing cascade trigger ordering. No RLS policy or table privilege changes are included.

Caregiver chat retains its ordinary two-row insert. End-user chat supplies the server-selected photo ID to the five-argument `persist_companion_end_user_exchange` RPC, which locks/rechecks the mapping, genuine anonymous Auth identity and same-profile photo before inserting the exchange atomically. The four-argument RPC remains a service-role-only compatibility wrapper for text-only exchanges. Neither path stores image bytes, paths, signed URLs, descriptions or locations as attachment metadata.

Live rendering remains `{ dataUrl, name }`. History returns message IDs and `hasReferencePhoto`, never private paths or photo IDs. The client restores attachments through `GET /api/chat/messages/[messageId]/reference-photo`, adding the selected profile parameter only in caregiver mode. The endpoint verifies current Auth/profile authorization, the historical assistant message's profile and saved association, the photo's profile/path, and the caller's private Storage read permissions. Client-supplied photo IDs do not select images. It returns only `{ referencePhoto: { dataUrl, name } }`, with `Cache-Control: no-store`; inaccessible/deleted images return a generic 404 and leave the client text intact.

Live tool and history retrieval share the same image loader: exact profile/photo matching, two-part profile-prefixed paths, JPEG/PNG/WebP and the existing 5 MiB bound. The live tool retains its metadata allowlist and one-image limit. Historical images load sequentially after text history becomes usable; aborting the page's effect stops further updates.

No user-uploaded chat-image persistence, general attachment model, multiple attachments, image snapshots/versioning, public Storage, logout, QR or Wi-Fi privilege changes are included. Replacing a saved image at its existing association displays its current contents; deleting it clears the attachment. Previously unrecorded historical photo associations cannot be reconstructed or backfilled.

## Verification

- TypeScript, ESLint, `node --test tests/companion-*.test.mjs` and whitespace checks.
- `supabase/tests/reference_photo_message_history.sql`: rollback-only valid/invalid photo associations, assistant-only enforcement, atomic rejection, caregiver inserts, release/revoke rejection, photo deletion, profile-delete cascades and RPC permissions.
- Existing end-user message persistence SQL suite also passes through the compatibility wrapper.
- Live HTTP/Supabase/model checks in both modes: immediate saved-photo display, persisted association, history flag/message ID and authenticated reconstruction of identical image data; ordinary text exchanges remain unassociated; unsigned/foreign/tampered-message and released-session access fail; deleting a photo preserves history text and clears attachments.
- Focused client tests verify reconstruction requests and graceful omission on image failure. No connected browser was available for a visual reload check.

Disposable profiles, messages, photos, access rows, Auth users and Storage objects were removed. Existing legitimate mappings/sessions and original Auth/message counts were retained. No test trigger or synthetic fixture is retained.
