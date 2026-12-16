# Social update spec (contract)

Integration branch: `social-update` (cut from `main`). Feature branches are cut from `social-update` and merged back by PR. `main` auto-deploys to production: **nobody targets, pushes to or merges into `main`**. Ryan approves the single final PR.

If the contract is wrong or missing something, choose the smallest sensible option, and say so in your report. Do not edit files another branch owns (§7).

## 1. Decisions (Ryan, 2026-12-15)
- Feed posts are visible to friends only, enforced on the server.
- Group boost: +10% XP per other person actively studying in the room, max +40%, added on top of the frozen streak multiplier. Daily XP curve and caps are unchanged.
- Sharing settings default to on, friends only. Friends see to-do counts, never to-do text (except inside a shared room).
- Each room member has their own session, timer, check-ins and to-do list. One member going idle never affects another. Breaks may not line up.
- No recording in rooms. No likes, comments or captions on posts.

## 2. House rules
- CLAUDE.md applies. **No code comments** in Java, TS, SQL or CSS. Match surrounding idiom (constructor injection, Lombok entities, records in `*Dtos.java`, exceptions from `config/`, `CurrentUser`, `PageResponse`, `SlidingWindowRateLimiter`; react-query, `lib/api.ts`, `Modal`, `Toggle`, `SegmentedToggle`, `lib/toast`, lucide, CSS tokens).
- Reuse design tokens. Layouts must work at 375px and 1280px, in light and dark, with 44px touch targets, labels on icon buttons and `prefers-reduced-motion` respected.
- Copy is short, plain and has no exclamation-heavy marketing tone. No em dashes in UI copy.
- Flyway is forward-only. Only use your assigned number: V88 activity, V89 rooms, V90 feed. `ddl-auto=validate`, so entities match SQL exactly. Timestamps are `TIMESTAMPTZ`/`Instant`. User FKs are `ON DELETE CASCADE`.
- Every endpoint checks ownership or friendship server-side. Someone who may not see a thing gets 404, not 403. Unverified users are refused the way `friend/` does it.
- WebSocket events are sent after commit (pattern: `ConversationService` `afterCommit`).

## 3. Working safely on this machine
- Ryan's own app is running on ports 8080 and 5173 against database `studily`. Never stop, restart or write to any of them. **Do not run the `pkill` line or the `studily` DELETE line from the verify skill.** Stop only processes you started, by PID.
- Work only in the worktree path you were given. Never `cd` to the main checkout. Never use bare `git stash`.
- The host JDK is 27 and breaks Lombok, so build in a container:
  ```
  podman run --rm --network=host -v "$PWD":/app:z -v "$HOME/.m2":/root/.m2:z -w /app \
    -e DB_NAME=<your db> -e JWT_SECRET=ci-test-secret-not-for-production-use-64chars-minimum-xxxxxxxxxx \
    docker.io/library/maven:3.9-eclipse-temurin-21 mvn -B -q test
  ```
- Your database (empty, Flyway fills it): `PGPASSWORD=postgres createdb -h localhost -U postgres <your db>`. Do not drop any database.
- To run the app, add `--name <your db>` and run `mvn -B spring-boot:run` with `-e SERVER_PORT=<your port>` `-e STORAGE_LOCAL_DIR=/app/target/storage` and `-e CORS_ORIGINS=http://localhost:<your vite port>`, plus `-Dmaven.test.skip=true`, then stop that container by name. For the UI, copy `vite.config.ts` to `frontend/node_modules/.<branch>.vite.config.ts` (ignored by git) with your ports and `strictPort: true`, and run `npx vite --config` on it.
- Frontend check: `cd frontend && npm ci && npm run build`.
- Browser checks: the Chrome extension is not connected, so use headless Playwright, which is already cached. In a script in your scratch directory: `createRequire("/home/rnaveee/.npm/_npx/e41f203b7505f1fb/node_modules/")("playwright")`, then `chromium.launch()`. Log in by setting `localStorage["studily.token"]`. New accounts also need `email_verified=true, welcomed_at=now()` in your own database. For the camera, launch with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`. Headless Chromium may lack H.264, so test the fallback there and say if MP4 was not exercised.
- Every new route in `App.tsx` must also be listed in `src/routes.json`, or the build fails.

| Branch | Worktree folder | Database | Backend port | Vite port |
|---|---|---|---|---|
| social-activity | social-activity | studily_activity | 8091 | 5191 |
| social-rooms | social-rooms | studily_rooms | 8092 | 5192 |
| social-recording | social-recording | studily_recording | 8093 | 5193 |
| social-feed | social-feed | studily_feed | 8094 | 5194 |

## 4. Git and PRs
- Run the `verify` skill (with the limits in §3 and your own database and port) right before committing code. Not needed for docs or tests.
- Small, plain commit messages in the style of `git log`. No Claude attribution or co-author lines.
- Push your own branch and open the PR with base `social-update`: `gh pr create --base social-update`. Never force-push after review has started.
- Builders do not merge. The reviewer merges with a merge commit only after CI is green, and only into `social-update`, in the order activity, rooms, recording, feed.

## 5. Scaffold already on `social-update`
Stubs the lead created. Keep the export names and props, and replace the bodies:
- `features/social/activity/FriendsStrip.tsx`: mounted on the dashboard, reused by the feed.
- `features/social/rooms/RoomPage.tsx`: route `/rooms/:code`.
- `features/social/rooms/RoomEndCard.tsx`: `{sessionId, roomCode, onDone}`.
- `features/social/recording/recorder.ts`: `canRecord()`, `beginRecording(session)`, `hasRecording(sessionId)`, `discardPrepared()`.
- `features/social/recording/RecordPrompt.tsx`: `{onSkip, onReady}`, shown by `StartSessionModal` before a solo session starts when `canRecord()` is true.
- `features/social/recording/RecordingFinish.tsx`: `{sessionId, onDone}`.
- `features/social/AfterSession.tsx`: shown by `SessionHost` once the summary closes. It picks `RoomEndCard` when the session has a `roomCode`, else `RecordingFinish` when there is a recording.

## 6. Features

### 6.1 Study activity (`social-activity`, V88)
DDL: `users` gets `share_online_status`, `share_session_status`, `share_session_view`, all `BOOLEAN NOT NULL DEFAULT TRUE`. `PrivacyDto` gains `shareOnlineStatus`, `shareSessionStatus`, `shareSessionView` (nullable in the request: a missing value keeps the current one, so an old open tab can't break).

```
GET /api/activity/friends -> [{userId, username, name, avatarUrl, flair, status, sessionViewable}]
GET /api/activity/friends/{userId}/session -> {userId, username, name, avatarUrl, flair,
    mode, status, plannedBlocks, blockMinutes, breakMinutes, currentBlock, startedAt,
    blocks:[{index,status,startedAt,dueAt}], creditedMinutes, tasksDone, tasksTotal, userPausedAt, serverNow}
```
- `status` is `STUDYING`, `ONLINE` or `OFFLINE`. STUDYING needs an ACTIVE session and `shareSessionStatus`. Otherwise ONLINE needs `WsSessionRegistry.isWatching` and `shareOnlineStatus`. Otherwise OFFLINE. Turning a setting off must look the same as being offline.
- `sessionViewable` = STUDYING and `shareSessionView`. The session endpoint returns 404 unless the caller is a friend and it is viewable right now.
- Sort STUDYING, ONLINE, OFFLINE, then name. Leave out banned and currently suspended users. No N+1 queries. Use your own repository interface instead of editing `StudySessionRepository`.
- Strip: horizontal scroll, same-size faces with the flair kept, a small status dot in the bottom corner (orange studying, green online, grey offline), and the name and a Studying / Online / Offline label below (Ryan, 2026-12-16). Friends' profile pages show the same dot and label, plus View session when viewable. Orange and viewable opens the live view, everything else opens `/users/:id`. Poll every 30 s while visible. With no friends, show a small "Add friends" link. Hidden for guests and unverified users.
- Live view: `Modal` with a ticking clock corrected with `serverNow`, the block progress bar, block x of y, paused and break states, to-do count. Refetch every 10 s. A 404 shows "session has ended".
- Settings > Privacy: three toggles. "Let friends view my session" is disabled while session status is off.

### 6.2 Multiplayer sessions (`social-rooms`, V89)
DDL: `study_rooms(id, code VARCHAR(8) UNIQUE, host_user_id NULL ON DELETE SET NULL, mode, planned_blocks, created_at, last_active_at, closed_at NULL)`, `study_room_members(room_id, user_id, joined_at, left_at NULL, PK(room_id,user_id))`, `study_sessions.room_id NULL REFERENCES study_rooms ON DELETE SET NULL`, and `group_bonus` on `study_session_blocks` (`NUMERIC(3,2) NOT NULL DEFAULT 0`). Index the FKs.

```
POST /api/study-rooms {mode, blocks|minutes, tasks}             -> {room, session}
GET  /api/study-rooms/{code}/preview                            -> {code, hostName, mode, plannedBlocks, studying, members:[{name,username,avatarUrl,flair}], full, closed, member}
POST /api/study-rooms/{code}/join {mode, blocks|minutes, tasks} -> {room, session}
GET  /api/study-rooms/{code}                                    -> room (members and past members only, else 404)
POST /api/study-rooms/{code}/leave                              -> StudySessionResult (ends the caller's session)
room = {code, createdAt, closed, boostPercent, serverNow, members:[{userId, username, name, avatarUrl, flair, studying, inRoom, minutes, session|null}]}
```
- `session` inside a member carries what §6.1's live session carries, plus `tasks:[{text, done}]`. `StudySessionDto` gains `roomCode` (nullable).
- Codes: 8 characters from an unambiguous alphabet, `SecureRandom`, matched case-insensitively. Rate-limit preview and join per user so codes can't be guessed.
- At most 10 people in the room at once. Lock the room row when joining. Joining with another session already running returns the existing 409. Leaving and rejoining is allowed and starts a new session. When a member's session finishes or expires they are no longer studying, and it changes nothing for the others.
- `minutes` is that member's own credited minutes across their sessions in this room.
- A room closes when nobody has had an open session in it for 30 minutes, or 24 hours after creation. Closed rooms stay readable to their members.
- **Group boost:** worked out when a block is CONFIRMED or PARTIAL. Count other distinct members whose own block in this room (RUNNING and not paused or past its check-in window, CONFIRMED or PARTIAL) overlaps at least half of this block's elapsed study time. `bonus = min(0.40, 0.10 × count)`. Effective multiplier = session multiplier + bonus. Store it in `group_bonus`. STUDY_COMPLETE uses the average `group_bonus` of the session's confirmed blocks. Tasks, coins and chests are not boosted. Show the live boost in the room.
- Reuse `StudySessionService` for starting, check-in, pause, resume, tasks and ending. Do not fork its rules. Take locks in one fixed order (the member's `user_progress`, then the room), so two members can't deadlock.
- WebSocket event `{"type":"roomChanged","code"}` goes to current members on join, leave, check-in, pause, resume, task change and end. The client refetches, plus a 30 s poll.
- UI: "Solo / Together" choice in `StartSessionModal`. `/rooms/:code` shows the preview and join form to newcomers, and the room to members: share link and code with copy, boost, each member's card with clock, block bar and list, own controls (reuse `SessionParts`). The session dock links to the room.
- `RoomEndCard`: canvas image with the Studily logo, date, and each member's picture, name and time below it. Copy, download and share (extend `lib/shareImage.ts` only if needed). Draw initials if a picture fails to load, and never taint the canvas.

### 6.3 Recording (`social-recording`, no migration)
- `SecurityConfig`: `camera=(self)`, microphone stays `()`, CSP gains `media-src 'self' blob:` (and `worker-src 'self' blob:` only if really needed).
- Flow: Start session (solo) → "Record this session?" → record modal: one-line consent text linking to Terms, camera permission with `audio: false`, live preview, camera picker, 1x / 0.5x → start. Denied or missing camera gives a clear message and a "Start without recording" button. Never block the session on recording.
- Lens: use a real ultra-wide device or zoom below 1 if the browser exposes it, otherwise a fisheye canvas effect labelled as an effect.
- Capture a JPEG frame on a timer and keep it in IndexedDB keyed by session, so a reload keeps it (offer to resume the camera after a reload). Adapt the interval and thin out old frames so the clip stays at about 30 s at 30 fps and storage stays bounded for a session of any length. Skip frames while the session is user-paused. Hold a screen wake lock and recover after visibility changes. Show a visible recording indicator with a stop button for as long as the camera is on. Stop all tracks when the session ends, the user logs out or recording is stopped. Delete leftover frames after 7 days, and on logout.
- `RecordingFinish`: renders the clip on the device with progress. Overlay: Studily logo and title in a corner, profile picture, start time, length. H.264 MP4 through WebCodecs plus one small maintained muxer dependency, falling back to `MediaRecorder`. Max 720p on the short side, target under 15 MB, hard limit 25 MB. Then: optional photo (camera or file, front or back), then Download and Share (`navigator.share` with files, hidden when unsupported). Leaving without saving asks for confirmation through `lib/confirm`.
- Export for the feed: `getFinishedMedia(sessionId) -> {video: Blob|null, poster: Blob|null, photo: Blob|null, width, height, durationMs} | null`, and an `actions` slot in the finish screen where the feed adds Post.
- Terms and Privacy: what the camera records, no audio, stays on the device until posted or shared, the user is responsible for everyone in frame and for having permission to record where they are, Studily is not liable for recordings made in private establishments. Update the "Last updated" dates.

### 6.4 Social feed (`social-feed`, V90)
DDL: `feed_posts(id, user_id, session_id UNIQUE NULL ON DELETE SET NULL, started_at, studied_minutes, video_key, video_type, poster_key, photo_key, width, height, created_at, deleted_at NULL)`, all sizes stored. `reports.post_id BIGINT NULL ON DELETE SET NULL`, and `ReportKind.POST`. A delete trigger queues every non-null key in `storage_trash`.

```
POST   /api/feed/posts (multipart: sessionId, video?, poster?, photo?) -> post
GET    /api/feed/posts?before={id}&size=12 -> PageResponse<post>
DELETE /api/feed/posts/{id}
GET    /api/feed/posts/{id}/video | /poster | /photo
POST   reporting goes through the existing report endpoint with kind POST
post = {id, user:{id,username,name,avatarUrl,flair}, startedAt, studiedMinutes, hasVideo, hasPhoto, width, height, createdAt, mine}
```
- Posts are visible to the author and current friends, on every read including media. Media also opens for admins when there is a report on the post.
- A post needs a video or a photo. The session must be the caller's own, finished, solo, with credited minutes. Start time and length come from the session, never from the client.
- Check file types by content: video only MP4 or WebM by magic bytes, max 25 MB. Re-encode images through the existing processor so location data is removed. Responses send `nosniff`, `Cache-Control: private` and the stored type. Limits: 10 posts a day, one per session.
- Deleting hides a post at once. If it has an open report, keep the files until the report is resolved, then purge. Admins can remove a post from the report.
- UI: nav item Messages becomes **Social** (`/social`), with a messages button and unread dot in the page corner to `/messages`. Social stays highlighted on `/messages`. `FriendsStrip` on top, then the prompt "Start a study session and post it for your friends to see!" linking to `/study`, then posts in 3 columns on desktop and 1 on mobile with infinite scroll. Poster first, video fetched with `api.getBlob` on tap, object URLs revoked. Video and photo switchable in one card. Delete for own posts, report for others. Empty and error states.
- Add Post to `RecordingFinish`, with a line saying friends will see it, and upload progress.
- Update Privacy for what a post stores and who sees it.

## 7. File ownership
- **activity:** `activity/**`, `user/User.java`, `user/PrivacyPrefsController.java`, V88, `features/social/activity/**`, `SettingsPage.tsx`.
- **rooms:** `studyroom/**`, `studysession/**`, V89, `features/social/rooms/**`, `features/learn/sessions/**`, `lib/ws.ts`.
- **recording:** `config/SecurityConfig.java`, `features/social/recording/**`, `package.json` and lockfile, `TermsPage.tsx`, `PrivacyPage.tsx`.
- **feed (after the others merge):** `feed/**`, `moderation/**`, admin report files, V90, `features/social/feed/**`, `Layout.tsx`, `MobileFooter.tsx`, and anything above it has to touch.
- **lead:** scaffold, CI, changelog. Anyone may append their own types to `types/index.ts` or keep them in their feature folder (preferred).

## 8. Tests
JUnit 5 + Mockito + AssertJ, in the style of the neighbouring tests. Must cover the authorization rules (stranger, pending request, ex-friend, setting turned off), and for rooms: boost sizes and the 40% cap, overlap under half, idle member, capacity race, rejoin, and a solo session giving the same XP as before. For the feed: wrong file type, oversized, somebody else's session, second post for a session, report and purge.

## 9. Final report format
Branch and PR, files changed, what was verified and how, what was not verified, deviations from this spec, questions.
