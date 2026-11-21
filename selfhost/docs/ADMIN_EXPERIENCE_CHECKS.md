# Admin experience verification

## Implemented
- Login presentation keeps the existing username/password server function and session setup.
- Show/hide password, native required-field validation, disabled fields and an immediate submission guard.
- Real muted ship/water footage, 12-second boundary-crossfaded loop, 875,749-byte desktop video, 119,990-byte mobile video, 17,294-byte poster.
- Reduced motion removes video sources and pauses playback; hidden tabs pause playback; listeners are cleaned up.
- All section links preload route code on intent; admin query defaults retain reads for 30 seconds while existing mutation invalidation remains unchanged.
- Header order search and the page editor settings link navigate without document reloads. Header search updates an already mounted Orders form.
- Sidebar group expansion, active highlights, mobile drawer, route-code skeletons and consistent CSS timing.
- Section fades do not retain transforms, so fixed order sheets remain viewport-anchored.

## Verified in the local preview
- All 28 sidebar links opened their correct headings under a temporary authorized test session; no document reloads.
- Incorrect credentials showed an error; password visibility toggled correctly.
- Video played and wrapped across the loop boundary; mobile chose its small video; reduced motion stopped playback and removed sources.
- Authenticated page refresh preserved the session.
- Header order search worked while already on Orders.
- Product dialog section controls, populated order detail sheet, Backup & Restore screen, sidebar group toggles, mobile drawer and tablet collapse.
- Delayed server responses left sidebar controls available and resolved real order data.
- Desktop, 390px mobile and 869px tablet layouts inspected.
- No browser runtime errors in the all-menu run.
- 20 tests passed across access, login schema, backup rules and error retry suites.

## Not verified
- Successful username/password sign-in using the owner's credentials: the authenticated checks used a temporary managed session, not their password.
- Product/order writes and destructive restore were deliberately not repeated on the live store for this presentation-only change.
- Live cPanel installation and device-level battery/GPU performance: no cPanel access. Existing media mappings ensure the packager downloads the videos/poster locally; no hosting-specific app patches or schema changes.
- No new cPanel ZIP was requested or built.

AI video generation was refused for insufficient credits. Licensed real footage was used instead; its provenance is recorded in src/assets/admin/LICENSE.md.