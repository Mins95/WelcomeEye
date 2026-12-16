# Changelog

## 0.4.11 - 2026-12-16

- Pinch or use the zoom buttons to enlarge live video up to 4×. Drag to pan and double-tap to toggle fullscreen. Optional Companion haptics are available in the [card editor](docs/card.md#live-viewing-on-phones-and-desktops).
- Resume paused playback on the same connection. The card checks for a fresh frame after reconnection where supported. Switching cameras resets zoom, sound and microphone.
- Improve audio sync after short interruptions, read missing channel counts from consistent AAC-LC headers and update WebRTC to aiortc 1.17.2.
- Retry temporary Google registration failures for Connect V1 cloud doorbells and show the reason and next retry in diagnostics. Handle combined Firebase encryption headers.
- [Installation, checks and rollback](docs/release-0411.md).

## 0.4.11-beta.2 - 2026-12-14

- [WelcomeEye card](docs/card.md#live-viewing-on-phones-and-desktops) adds pinch zoom, panning, double-tap fullscreen and optional Companion haptics. Closing or switching cameras resets zoom and sound. Listening never starts the microphone.
- Resume paused browser playback on the existing stream. WebRTC checks for a fresh frame after reconnection where supported. A delayed subscription cleanup no longer blocks a camera switch after Home Assistant confirms release.
- Update the reproducible native CRC32C build to [aiortc 1.17.2](https://aiortc.readthedocs.io/en/latest/changelog.html) for DTLS compatibility and bounded RTP retransmissions.
- Keep AAC-LC audio aligned with the local video after brief dropouts. QV can recover a missing channel count from complete, consistent AAC-LC headers. Device testing is pending.
- Accept combined encryption headers in Firebase web notifications and reject ambiguous parameters. Google enrollment and sender checks remain unchanged.

In HACS, select **v0.4.11-beta.2** for Philips WelcomeEye, restart Home Assistant and refresh the dashboard. Keep your existing integration entry and card. To try the new gestures, open the live picture. **Button haptic feedback** is optional in the card editor and defaults to off. To roll back, select **v0.4.10** in HACS, restart Home Assistant and refresh the dashboard.

## 0.4.11-beta.1 - 2026-12-14

- Connect V1 can now recover automatically when Google temporarily refuses cloud doorbell registration. A new enrollment rejected with `PHONE_REGISTRATION_ERROR` retries after 1 minute, then 5 minutes, then every 15 minutes. Saved installations keep their credentials.
- Integration diagnostics now show the last recognized Google refusal, the retry reason and the scheduled delay. Unknown responses and configuration errors stop automatic registration.
- For [issue #21](https://github.com/Mins95/WelcomeEye/issues/21), install this beta from HACS, restart Home Assistant and keep your existing entry. Leave V1 cloud notifications enabled and allow retries to finish. Once connected and subscribed, press the doorbell once and download diagnostics. [Troubleshooting](docs/v1-cloud-doorbell.md#registration-recovery-in-0411-beta1). To roll back, select 0.4.10 in HACS and restart Home Assistant.

## 0.4.10 - 2026-12-04

- Fix the Home Assistant 2026.12 startup warning about the deprecated `UNDEFINED` alias. The main camera keeps the device name and the second entrance uses its existing translation.
- The card can start WebRTC negotiation earlier and accept late TURN candidates.
- On single-entrance Connect 2 R001 installations, local channel 0 rings can save a photo. Repairs reports a missing photo directory, and the optional Companion blueprint matches attachments to the ringing entrance.
- [Install, verify and roll back](docs/release-0410.md).

## 0.4.10-beta.1 - 2026-12-02

- The WelcomeEye card sends its WebRTC offer while the browser is still gathering connection candidates. A TURN relay discovered later can reach the viewer that opened the session.
- On a Connect 2 R001 with one entrance and automatic ring capture enabled, a local press reported on channel 0 can now save the entrance photo. Ring automations still receive channel 0. Two-panel installations keep their configured ring mapping.
- Home Assistant Repairs warns when the media directory selected for new photos is missing. Restore the directory or choose another under **Reconfigure → Photo management**.
- If you use the optional Companion notification blueprint, re-import the beta version to match each attachment to the selected intercom and entrance. [Install, test and roll back](docs/release-0410-beta1.md).

## 0.4.9 - 2026-11-27

- Update the WebRTC player to aiortc 1.17.0 with native CRC32C. This release includes upstream fixes for media renegotiation, replacing a track and reporting RTP statistics.
- Align the HACS minimum with Home Assistant 2025.12.0. Core 2025.10 and 2025.11 pin PyAV 13, below the supported range of both the previous and current WebRTC packages.
- Compare video frames encoded and sent by Home Assistant with the packets and frames received by the browser when troubleshooting a blank player. The quality display is optional.
- Promote the 0.4.9 beta features, including optional passive HomeKit previews on V1/R001, ring photos limited to an existing live view of the same entrance, per-button opening confirmation and private opening history for R002 and Connect 3.
- [Install, check your player and roll back](docs/release-049.md).

## 0.4.9-beta.2 - 2026-11-19

- On V1 and Connect 2 R001, **Reconfigure → Photo management → Use passive camera previews (HomeKit)** lets a thumbnail request use an image from the same entrance that is less than 60 seconds old. The option is off by default. The WelcomeEye card’s **Photo** button still requests a fresh image.
- A separate option on all models restricts ring photos to an existing live view of the ringing entrance. You can choose the Home Assistant media directory for new photos and enable a separate confirmation for each opening button on the card.
- Improve video recovery and cleanup, defer QV JPEG encoding until an image is requested, and decode announced PCMU audio on legacy devices. The standard Home Assistant player supports microphone control on compatible main R002 and Connect 3 cameras with the HA two-way audio feature enabled.
- Require verified CGI and the expected QV credential protection for R002 TCP media. Enforce cloud alarm channel permissions for shared accounts, handle token changes, and add private opening history for R002 and Connect 3. Badge-passage detection on R001 is still unconfirmed.
- [Installation, HomeKit test and rollback](docs/release-049-beta2.md).

## 0.4.9-beta.1 - 2026-11-18

- Keep the saved-photo preview visible until the current WebRTC session has decoded video. Guard delayed browser events across camera changes and popup reopening; sound and microphone remain independent.
- Fix a reproduced cleanup defect when Home Assistant reuses a WebRTC session identifier: reject replacement offers during unfinished cleanup and give subsequent viewers their own cleanup task.
- Accept narrowly defined formatting defects in ignored Connect 3/R002 cloud-history text fields. Device/channel authorization, result codes, XML size/depth limits and authentication parsing remain strict.
- For a history-only HTTP 404, recheck authenticated device grants, renew this HA client's alarm session once and retry the read within the existing 30-second deadline. Renewals are spaced by at least one minute; no account login, FCM re-registration or subscription change is performed. Other HTTP errors, empty responses and unexplained provider codes do not trigger this recovery.
- Add synthetic lifecycle, browser-frame and local HTTPS cookie-renewal regressions. Existing entries, credentials, camera IDs, capture timing and single-attempt output commands are retained. No new hardware result is claimed. [Candidate checks and rollback](docs/release-049-beta1.md).

## 0.4.8 - 2026-11-12

- Promote the 0.4.8 changes to stable at the maintainer's request, preserving existing entries, entity IDs, credentials, certificate approvals, opening permissions and cards.
- Recover Connect 3/R002 cloud reception after temporary connection failures with progressively spaced retries; keep authentication, TLS and invalid-protocol failures explicit.
- Privately retain successfully authenticated protected V1/R001 endpoints across restarts, with configuration matching, normal login/protection checks and bounded discovery fallback. Improve discovery diagnostics without exporting private endpoints or raw messages.
- Wait three seconds from the first decoded video frame, then select a newly received JPEG for fresh photos across supported families and channels. The four-second beta.2 trial was reverted after the maintainer reported no improvement. Existing stabilized streams, live video and audio remain immediate; sound and microphone stay independent.
- Preserve on-demand media, passive QV/secondary previews and single-attempt opening controls. The configured delay after a ring is separate. Acquiring video for a photo can still interrupt the monitor call.
- Refresh the English guides and stable badges. [Installation, validation and rollback](docs/release-048.md). Earlier releases remain unchanged.

## 0.4.8-beta.2 - 2026-11-11

- Wait four seconds from the first decoded video frame before publishing a fresh photo. This addresses the observed monochrome startup frame on Connect 2 R001 and applies to V1, R001, R002 and Connect 3, including secondary channels, manual/ring captures and camera previews.
- Select an image received after stabilization; never return the early cached frame just because a timer expired. Established streams keep their normal photo cadence, while live video and audio remain immediate.
- Allow five seconds for an active-stream JPEG so the four-second warmup cannot exhaust its wait. Preserve cancellation, shared sessions, opening controls and passive-only previews on QV/secondary cameras. The configured delay after a doorbell press is unchanged. Acquiring video for a photo can still interrupt the indoor monitor call.
- [Installation, validation and rollback](docs/release-048-beta2.md). Stable 0.4.7 and previous prereleases remain unchanged.

## 0.4.8-beta.1 - 2026-11-07

- Recover Connect 3/R002 cloud doorbell reception after temporary connection failures with progressively spaced retries. Authentication, TLS, configuration and invalid-protocol failures remain explicit errors; disabled cloud stays disabled.
- Retain the last successfully authenticated protected V1/R001 endpoint privately across Home Assistant restarts. Reuse it only for the same configured device and credentials; discard stale or failed hints and perform bounded discovery before login. Older unprotected V1 connections keep their explicit approval and fresh-discovery requirements.
- Expand legacy discovery diagnostics to distinguish send errors, missing responses and rejected replies, without exporting addresses, device identifiers or packet contents.
- Preserve existing entries, media/capture behavior, TLS approvals and single-attempt physical commands. No badge-detection capability or new hardware result is claimed.
- [Installation, simulated validation, field checks and rollback](docs/release-048-beta1.md). Stable 0.4.7 and earlier releases remain unchanged.

## 0.4.7 - 2026-11-07

- Promote 0.4.7-beta.3 to stable, retaining its functional code, existing entries, entity IDs, credentials, TLS approvals, output permissions and dashboard settings.
- Include auxiliary-camera selection for legacy V1 / Connect 2 R001, based on [@rpouetpouet's PR #16](https://github.com/Mins95/WelcomeEye/pull/16), with the reported video/photo results. Auxiliary inputs do not gain microphone or relay controls.
- Include standard HA doorbell events, the optional saved-photo notification blueprint, photo zoom/navigation, independent microphone-processing preferences and optional live stream statistics.
- Include on-demand administrator reads for Connect 3/R002 cloud history, configured badge catalogues and device/SD information, plus HA 2026.11 lifecycle and media-session reliability improvements. Reads remain firmware dependent and do not establish badge-passage identification.
- Include legacy H.264 recovery fixes and recovery diagnostics. Keep the existing capture timing, local/cloud doorbell routes and single-attempt opening-command protections.
- Refresh the English installation guides, stable-version badges and resource links. [Release notes, validation evidence and rollback](docs/release-047.md).

## 0.4.7-beta.3 - 2026-11-06

- Fix legacy Connect V1 / Connect 2 R001 H.264 recovery: decode complete received images directly so a corrupt image cannot remain buffered and cause the next valid recovery image to be discarded.
- Keep rejected images out of the MPEG-TS output, preserve codec headers when an image is rejected or skipped, and restore the same headers for decoding and playback after a reset.
- Add recovery-pending status, successful recovery counts and last recovery duration to media diagnostics. Recovery is confirmed only when the decoder produces an image; decode warnings remain visible.
- Add synthetic H.264, audio, photo and diagnostic regressions. The recovery defect is reproduced in software; the cause of the original device's invalid data is not established and this candidate still needs a hardware check.
- Preserve beta 2 features, existing entries, camera IDs and settings. R002/Connect 3 decoders, capture timing and physical opening commands are unchanged. [Update, quick check and rollback](docs/release-047-beta3.md).

## 0.4.7-beta.2 - 2026-11-05

- Add standard Home Assistant doorbell event entities alongside the existing ring sensors and event bus. Accepted live rings remain the only source; startup and restored state never produce a new press.
- Add a photo notification blueprint using an already saved visitor image, without taking another snapshot or opening live video.
- Add accessible saved-photo zoom and navigation, configurable browser microphone processing and optional live WebRTC quality statistics. These options do not alter intercom volume or call duration.
- Add voluntary, administrator-only device information and SD status reads for Connect 3/R002. Report declared capabilities separately from validated support; do not automatically enable features or perform storage maintenance.
- Harden card metadata timeouts, cancellation and visibility handling. Do not replay a previous WebRTC offer when Home Assistant reconnects; sound and microphone remain separate.
- Preserve the shared media lease while a replacement HA/HomeKit reader waits for the previous encoder to drain. Cancel and release pending acquisitions when that reader leaves. Document the existing native HA recording path without enabling preloading or adding a persistent restreamer.
- Add Home Assistant 2026.11 in-place entity rename hooks, preserving camera sessions and updating photo/switch references. Extend the isolated Core validation matrix without raising the minimum supported version.
- Close late QV connection results, reject duplicate session starts and stop queued writes after closure across Connect 3 TLS/TCP and R002. Move cloud bootstrap TLS context construction off the event loop.
- Add an administrator-only, read-only `read_badge_catalog` action for Connect 3 / R002 CGI endpoints. Return counts by default; badge identifiers and names require an explicit detail request and never enter diagnostic exports. Firmware support and correlation with opening events are not assumed. [Usage](docs/badge-catalog.md).
- Add an administrator-only `cloud_history` action for Connect 3 and R002, using the existing verified cloud session. Read up to 60 records on demand without polling, replaying rings, taking photos or modifying vendor history.
- Decode the SDK's reported opening method (including application and RF card), filter every record by device and authorized channel, bound pagination/time, and cancel pending reads on unload. Private record identifiers, badge numbers and media URLs are excluded from diagnostics.
- Add FR/EN/ES action descriptions, synthetic protocol/lifecycle/permission tests and a local HTTPS regression. [Usage and validation limits](docs/cloud-history.md). Existing physical opening commands remain unchanged.
- [Installation, short validation procedure and rollback](docs/release-047-beta2.md). Newly exposed device reads and Companion photo delivery still need field validation; no new hardware support is claimed by synthetic tests.

## 0.4.7-beta.1 - 2026-11-05

- Add an optional auxiliary-camera input for the second video source on legacy Connect V1 / Connect 2 R001. Input 2 keeps the existing second-panel route; input 3 selects the monitor's auxiliary camera. Existing entries, camera IDs and dashboards are preserved.
- Based on [PR #16](https://github.com/Mins95/WelcomeEye/pull/16) by [@rpouetpouet](https://github.com/rpouetpouet), whose original commit is retained. Thanks for the implementation and Connect V1 video/photo field report in [issue #15](https://github.com/Mins95/WelcomeEye/issues/15).
- Keep auxiliary microphone and opening commands unavailable even if secondary permissions were previously saved. Changing input revokes those approvals; commands already queued cannot move to a different input.
- Preserve secondary ring selectors when an auxiliary camera is configured, preventing them from requesting a photo from the main camera. Primary ringing and capture timing are unchanged.
- Translate the source selector into English, French and Spanish; add configuration, snapshot, routing and actual Home Assistant/loopback WebRTC regressions. R002, Connect 3 and the stable 0.4.6 release are unchanged.
- [Installation, short test and rollback](docs/release-047-beta1.md). This beta's final package still needs confirmation on the contributor's hardware; no auxiliary microphone, relay or additional hardware support is claimed.

## 0.4.6 - 2026-11-05

- Publish the stable card update: Full/Compact layouts, WelcomeEye/Home Assistant theme, saved-photo preview/history, optional muted autoplay and automatic closing. Sound and microphone remain separate.
- Keep inactive Android/WebView video controls from covering saved photos, including on Tap Scheduler. Preserve custom labels, fixed opening targets and existing dashboards.
- Show Cloud connection and Doorbell subscription for V1, R002 and Connect 3, using existing receiver callbacks without extra polling or automatic enrollment.
- Support older Connect V1 / DES9900VDP devices through explicit approval of their unencrypted local protocol, with bounded firmware reads and safe diagnostics. An owner reports successful operation in issue #14; existing protected devices never fall back to this connection.
- Remove provisional wording from the current interface and guides, retain private configuration keys and entity identities, and refresh the English installation, card, cloud and photo documentation.
- Preserve the known monitor-ringing interruption when a new media session is acquired for a photo or live view. [Release notes, field evidence and rollback](docs/release-046.md).

## 0.4.6-beta.3 - 2026-11-03

- Support the older Connect V1 / DES9900VDP discovery response (A008), with explicit endpoint-bound approval before the unencrypted local login. Protected devices never fall back to this mode.
- Use the APK legacy login, Start/Stop AV, microphone and output packets on the existing V1 media lifecycle. Keep photos and optional V1 cloud ringing available. Hardware validation of this older variant is still required.
- Read the firmware through the bounded, read-only 469/470 query during legacy setup. Diagnostics distinguish reported firmware, no response and read failure, and include safe login results. No extra query in existing protected V1 video sessions.
- Preserve single-shot output commands, cleanup, existing installations and the stable release. [Test procedure and rollback](docs/release-046-beta3.md).

## 0.4.6-beta.2 - 2026-11-01

- Add **Cloud connection** and **Doorbell subscription** diagnostic entities for Connect V1, Connect 2 R002 and Connect 3. Find them on the device page; no dashboard YAML or new enrollment is required.
- Keep receiver connectivity separate from the last subscription result. A confirmed subscription does not guarantee delivery of every doorbell press; an interrupted receiver reports disconnected even if local video works.
- Update states through the existing listener callbacks, with no additional cloud polling, media acquisition or capture. Preserve entries, credentials and existing entity IDs. Cloud disabled remains disabled.
- Translate names and subscription states into English, French and Spanish. Retain all beta 1 card options and the Tap Scheduler saved-photo fix. [Installation and short test](docs/release-046-beta2.md).

## 0.4.6-beta.1 - 2026-11-01

- Add Full/Compact layouts and WelcomeEye/Home Assistant theme appearances to the graphical card editor, with independent settings and existing custom names preserved.
- Show the latest saved photo and an inline history of up to 12 photos per entrance, with enlargement and refresh. Read saved files with HA permissions; browsing never acquires device media or takes a photo.
- Keep Sound and Microphone separate. Add opt-in visible-card autoplay (OFF by default, muted, microphone OFF), optional 30/60/120-second closing, and a video-only retry control.
- Improve request cancellation, late-response isolation, editor behavior and mobile layout; preserve fixed opening targets, media protocols and capture timing.
- Hide the inactive native video surface so Android/WebView play placeholders cannot cover the saved photograph, as reported on Tap Scheduler. Restore it only for connected WebRTC playback.
- Remove old generated “essai/trial/prueba” secondary-button names, including retained inactive registry entries, without changing entity IDs, personalized names or approvals.
- Document appearance/layout settings, complete YAML options, nested cards and Browser Mod popup JavaScript, photo history, install checks and rollback. [Card guide](docs/card.md) · [Beta notes](docs/release-046-beta1.md).
- Existing ringing interruption when acquiring device media remains. Autoplay can also acquire media; it must be deliberately enabled. Saved-photo preview/history do not open a live connection.

## 0.4.5 - 2026-11-01

- Promote 0.4.5-rc.2 to stable with its existing media, cloud, photo and session behavior. Keep all saved entries, entity identities, credentials, authorizations and dashboards.
- Confirm Connect 3 as validated, including cloud ring reception; update R002 doorbell/photo support and Docker bridge feedback.
- Include the 0.4.5 series fixes for QV cloud delivery, R002 audio/authentication, media continuity and local on-demand video/audio export for HA/HomeKit consumers.
- Provide R002 manual photos and opt-in Connect 3/R002 ring photos; retain the optional photo sidebar and 0–120-second ring capture delay (default 4).
- Replace remaining provisional interface wording in French, English and Spanish; retain explicit security approvals and fixed physical-command targets.
- Refresh the English homepage, compatibility table, installation, card, photo and cloud guides. Keep the known photo/monitor interruption explicit. [Release details and rollback](docs/release-045.md).

## 0.4.5-rc.2 - 2026-10-30

- Add photo preferences under **Reconfigure → Photo management** for every WelcomeEye family: sidebar library visibility (ON by default) and automatic ring photo delay (0–120 seconds, 4 by default).
- Keep saved photos and Media access when the sidebar is hidden. A shared library stays visible if any loaded device enables it.
- Preserve the bounded capture time after the configured delay, pending-capture cancellation and per-channel isolation. A longer delay does not fix the known ringing interruption caused by opening media.
- Preserve existing entries, credentials, entity IDs and capture enablement. [Settings, validation and rollback](docs/release-045-rc2.md).

## 0.4.4 - 2026-10-17

- Publish the 0.4.4 stable series: one multichannel card with custom names, independent opening commands, automatic local certificate setup, photo management/retention, and French/English/Spanish interfaces. Preserve existing entries and the previous stable release.

- Add opt-in Connect 3/R002 cloud doorbell enrollment through Reconfigure: separate APK account/Firebase profiles, authorized device selection, independent HA subscriptions, per-entrance sensors and fresh deduplicated call events. No media or photo acquisition on a notification. Hardware delivery and phone coexistence remain to verify. [Setup and test](docs/qv-cloud-doorbell.md).
- Authenticate the credential-free service directory with the APK's narrowly scoped vendor CA; account and notification APIs retain standard HTTPS certificate and hostname verification. Keep credentials and replay state private; disable/removal cleans only HA's own subscriptions.
- Remove experimental branding from validated media and opening controls in French, English and Spanish. Keep existing configuration keys, entity identities, saved permissions and physical targets.
- Record R002 hardware confirmation for video, sound, microphone and openings, including the RC4 report of 16 October. Keep unresolved secondary microphone routing and bell 1/2 mapping explicit.
- Preserve separate TCP/certificate consent, opening codes, per-target authorization and one attempt per click. Native Connect 3 alarm listening has produced heartbeats without a proven bell event; no ring event is inferred. [0.4.4 notes and rollback](docs/release-044.md).

## 0.4.4-rc.4 - 2026-10-14

- Add a separate, disabled-by-default Connect 3 native v2 alarm TCP trial in **Reconfigure → Advanced options**, with explicit target confirmation. The login sends a reusable hash without TLS; CGI always uses verified HTTPS. Media TCP approval does not authorize this trial.
- Use `welcomeeye_local.connect3_listen_doorbell` with `start` / `status` / `stop` for at most 90 seconds, without video or physical commands. Firmware acceptance and doorbell 1/2 mapping still require hardware confirmation; no HA ring event is inferred.

## 0.4.4-rc.3 - 2026-10-13

- Add four independent opening-command choices in Reconfigure, within each model's supported capabilities. Hide and block secondary commands without the second-panel option; retain saved choices while revoking secondary consent on disablement.
- Display every authorized command under both camera views, with existing custom labels and fixed `(channel, output)` targets. A camera change never retargets a relay. Release incompatible media before a cross-channel command, refuse on failed cleanup and avoid automatic video reopening.
- Preserve entity identities, existing connection and certificate approvals, per-target output authorization, one physical attempt per explicit click and uncertainty/no-replay protections.
- Republished RC3: replace the autonomous Connect 3 preflight refusal with a real bounded native alarm diagnostic, using the APK control setup/login/subscription sequence and CGI-verified key material. Start/status/stop needs no video, microphone or output; one configured connection, at most 90 seconds, no fallback. Synthetic local TLS/TCP tests cover the exchange and cleanup. A331 subscription compatibility and physical meaning of notifications still need the owner's test; no HA ring event is inferred.
- Preserve media, secondary microphone trials, manual photos and the separate known automatic-ring-photo limitation. [FR/EN test guide and rollback](docs/release-044-rc3.md) · [Targeted SDK proof](docs/connect3-native-alarm-evidence.md).

## 0.4.4-rc.2 - 2026-10-09

- Recover transient card/module loading and metadata failures; isolate stale replies and show only the selected entry's authorized outputs.
- Add explicitly enabled secondary microphone trials using each family's APK path: selected QV live context on Connect 3, shared LT channel 17/audio 18 on V1/R001. Physical speaker routing still needs confirmation; R002 is excluded.
- Add fresh manual photos from already-open Connect 3 streams and the secondary V1/R001 stream, with separate images/storage and no additional media connection.
- Enrich bounded Connect 3 doorbell observations and existing V1/R001 ring-channel diagnostics. No autonomous Connect 3 ring detection or automatic ring photo is claimed.
- Keep short encrypted AAC silence packets from terminating talk; count skipped packets without inventing padding. Preserve primary media, explicit single-shot outputs and private credentials. [Install, tests and rollback](docs/release-044-rc2.md).

## 0.4.4-rc.1 - 2026-10-09

- Add six independent WelcomeEye card labels for the two entries, strikes and gates, with graphical editing and retained YAML configuration. Physical routes never depend on names or the selected camera.
- Add separate Connect 3 secondary strike `(2,1)` and gate `(2,2)` trials, each disabled by default and requiring explicit target approval. Use the matching live session, serialize all four targets and preserve one-shot/no-retry behavior. Native ACKs remain distinct from physical validation.
- Refresh card metadata after channel options, entity loading and HA reconnection; the selector no longer stays cached as a single entry.
- Observe doorbell candidates on either already-open Connect 3 video channel using the same reader. Add channel-scoped timing, manual-marker correlation and sanitized per-target diagnostics. No inferred ring event, background media or new alarm login is introduced.
- Trace SDK native alarm login/subscription and microphone routing further. Independent doorbell listening and channel-2 microphone remain unproven and unavailable; secondary outputs and audible sound need hardware feedback. Preserve the stable release and other models. [FR tests](docs/connect3-four-outputs.fr.md) · [EN tests](docs/connect3-four-outputs.md) · [SDK evidence](docs/connect3-rc1-sdk-evidence.md).

## 0.4.4-beta.9 - 2026-10-09

- Share the second-outdoor-panel option and card selector with V1 / Connect 2 R001, using their own APK-derived media selector; secondary hardware validation remains pending.
- Keep secondary ringing from being illustrated with a primary-camera photo when the two-panel option is enabled. Existing primary capture behavior remains unchanged.

- Connect 3 multichannel camera: the primary and secondary sources share one WelcomeEye card, with editable labels and source changes that wait for the previous stream and microphone to close. Camera registry IDs and customizations are retained.
- Add downstream audio to channel 2 and remove the temporary 60-second video trial. Each source has separate video/audio state and diagnostics. Channel 2 microphone and physical outputs remain unavailable because their routing is not validated; existing entry-1 controls keep their explicit target.
- Simplify Connect 3 setup with automatic endpoint inspection, certificate approval and an explicitly approved QV TCP proposal when supported. Manual IP setup works without UDP discovery, including routed VLANs. Existing connection and security choices are preserved.
- A simple **Second outdoor panel** option covers inconclusive channel metadata. Successful user-started streams are remembered privately for the same endpoint; startup never opens video to count cameras.
- Hardware evidence: A331 entry 1 video, audio, microphone, outputs and return to Philips confirmed; entry 2 video confirmed with beta.8. Entry 2 audible sound still requires owner validation. Standby doorbell and photos remain under investigation. [Setup](docs/connect3-auto-tls.md) · [Test / rollback](docs/release-044-beta9.md).

## 0.4.4-beta.8 - 2026-10-09

- Add **Test camera channel 2** beside the existing Connect 3 camera in Home Assistant. Opening it requests QV channel 2 from the same configured device; whether it shows the second outdoor panel remains to be tested.
- Video-only trial, one active channel, automatic closure after at most 60 seconds. No microphone, opening command or automatic retry. Separate trial diagnostics; existing channel 1 remains unchanged.
- Beta.7 video, sound, microphone, strike/gate operation and release back to Philips were confirmed by the owner on one A331 installation. This does not validate the second monitor or channel 2. [Short test](docs/release-044-beta8.md).

## 0.4.4-beta.7 - 2026-10-09

- Decode downstream audio already received on the explicitly selected Connect 3 TCP session. Reuse the existing bounded decoder and WebRTC audio track; no additional device command or connection. Unsupported audio does not interrupt video.
- Add a separate TCP microphone/control opt-in, off for existing entries. Openings also require their enablement and Philips code, with one send and no automatic retry. Preserve TLS, other models, authentication and certificate checks; retain the RSA 1024/zero-date regression over TLS 1.2.
- Beta.6 video was confirmed on one A331 installation: 372 decoded frames without errors, first frame in 1.052 seconds, and Philips could reopen video. Audible sound, microphone and physical openings on TCP still require owner validation.

## 0.4.4-beta.6 - 2026-10-09

- Support the reported Connect 3 RSA 1024-bit certificate through separate explicit approval tied to its exact fingerprint. When its validity dates are also identical, both approvals are required. The weak key remains weak; no global TLS/security-level change or automatic acceptance is introduced.
- Preserve private endpoint-specific approvals across restart and reconfiguration; changed certificates require fresh consent before credentials. Existing strong-key TLS paths, QV media/control protocols and CRC32C remain unchanged.
- Reproduce the combined non-positive serial, equal 1969 dates and RSA 1024 key with signed synthetic certificates and local HTTPS/QV video tests. A331 hardware video remains unconfirmed. [One-device test and rollback](docs/release-044-beta6.md).

## 0.4.4-beta.5 - 2026-10-08

- Allow explicit, per-certificate approval of Connect 3 certificates whose validity start and end are identical, matching the A331 owner's reported 1969 dates. Require a dedicated unchecked consent box, recheck the same certificate before saving, and bind the private exception to its exact SHA-256, dates and configured endpoint.
- Retain the original dates and DER, key-strength checks, HTTPS pin verification before credentials, and separate CGI/media policies. Ordinary expired/future certificates and reversed validity intervals remain refused. A matching approval survives restart/reconfiguration; no automatic certificate replacement or transport fallback is added.
- Test synthetic zero-duration certificates through approval, pinned HTTPS and QV TCP video. Hardware A331 video is still unconfirmed; TCP remains video-only. Other models, CRC32C and stable 0.4.3 are unchanged. [Test and rollback](docs/release-044-beta5.md).

## 0.4.4-beta.4 - 2026-10-08

- Show the parsed certificate validity start/end dates directly in failed Connect 3 setup, including equal or reversed intervals. Give an explicit validity-period error instead of the generic malformed-certificate message. No browser certificate inspection, console, or manual fingerprint is needed to obtain these dates.
- Keep the existing refusal, expiry checks, exact pinning and no-credentials-before-trust policy. This is a diagnostic update for the A331 owner's beta.3 rejection, **not a confirmed A331 video fix**. No device, media protocol, CRC32C, or other-model behavior changed. [One-step tester procedure](docs/release-044-beta4.md).

## 0.4.4-beta.3 - 2026-10-08

- Separate automatic CA authentication from explicit local-certificate pin approval. Retain bounded DER parsing, validity/key-strength checks, exact pins before credentials and changed-certificate approval; remove inappropriate custom CA-extension and own-key signature gates from the local-pin path.
- Preserve safe partial certificate metadata and the exact verification stage on failed setup. No certificate bytes, private fingerprints or credentials are exposed.
- Recheck the APK HTTPS/QV TCP chain and test onboarding through real local TLS/CGI and QV TCP sockets, H.264 decoding, shared consumers and three open/close cycles. No media protocol, CRC32C or other-model changes. A331 hardware validation remains pending. [Install, test and rollback](docs/release-044-beta3.md).

## 0.4.4-beta.2 - 2026-10-08

- Fix false TLS certificate rejection caused by decoding unknown, noncritical vendor extension values. Preserve bounded outer DER checks, strict SAN parsing and refusal of unknown critical extensions.
- Correct self-issued certificate handling after a successful system-CA and IP verification: equal subject/issuer names alone do not mean the leaf signed itself. Untrusted invalid self-signatures remain refused.
- Show a sanitized TLS verification result in failed setup/reconfiguration, including before an entry exists: endpoint, fixed rejection reason, serial sign and public-key type/size. Weak-key policy failures are distinguished from malformed DER. No certificate, fingerprint, address or secret is included in this section or stored.
- Preserve the selected TCP mode and valid nonsecret form values after an error; do not silently reset a failed TCP submission to TLS. Clear pending approval references when certificate reinspection is cancelled.
- Keep TCP video scope, verified HTTPS, cipher gates, TLS defaults, key-strength policy, CRC32C and existing releases unchanged. Synthetic reproductions prove the parser bugs; the exact certificate failure on A331 hardware still requires the next tester report. [Retry instructions](docs/release-044-beta2.md).

## 0.4.4-beta.1 - 2026-10-08

- Automate Connect 3 TLS setup: retrieve HTTPS/media certificates separately, verify system trust and IP identity, and save approved fingerprints privately. Unknown local certificates require one explicit first-use confirmation, with read-only details. TCP mode checks HTTPS only and combines an unknown-certificate approval with TCP consent. No OpenSSL or manual fingerprint entry is required.
- Preserve existing entries, secrets, QR identity binding and manual pins. Changed certificates or approved endpoints block connections and raise a Home Assistant Repairs issue; reapproval never silently replaces trust. Expired/malformed certificates are refused. Manual configuration uses unicast, without mandatory discovery.
- Clarify Connect 3 certificate inspection failures with the configured port and fixed network/TLS reasons. A TCP connection failure before a certificate is received is not an approval problem; no port scan, guessed port or automatic transport fallback is added.
- Add an explicitly selected Connect 3 QV TCP 34567 video-only trial alongside the default TLS media path. HTTPS 443 remains verified; no automatic fallback, port scan or new discovery is added. Manual password setup needs no discovery; imported QR credentials retain their existing identity check. Sound, microphone, strike and gate are blocked in TCP mode, even if previously enabled.
- Require successful SDK setup with AES-256 mode 2 and SHA-256 selector 1 before TCP PLAY. Encrypt the complete PLAY header/body using the 32-byte stream key retrieved over verified HTTPS; refuse modes 0/1 and SHA selector 0 before sending credentials. Fixed-IV encryption, unkeyed SHA-256 and unauthenticated setup do not establish TLS-equivalent server identity or media integrity.
- Preserve the TLS 8443 audio/microphone/output path, other models, stable 0.4.3 and the native CRC32C dependency. The new TCP path and automatic setup changes await owner hardware validation; no new hardware success is claimed. [Installation, validation and rollback](docs/release-044-beta1.md).

## 0.4.3 - 2026-10-07

- Correct dependency installation on Home Assistant 2026.10 / PyAV 19 while retaining the native CRC32C backend. The original aiortc derivative's `av<18` requirement conflicted with Core's `av==19.0.0`; the new compatibility build is tested without bypassing Core constraints or downgrading PyAV. If the initial 0.4.3 is already installed, **Redownload 0.4.3 in HACS and restart HA**.
- Promote beta.13 with the same device behavior. Connect V1 cloud doorbell delivery and automatic HA photos are now hardware-confirmed; cloud notifications remain optional and OFF until enabled in Reconfigure.
- Include Connect 3 local authentication, live video, downstream audio, microphone support and single-shot opening controls. Video, downstream audio, strike and gate are hardware-confirmed; physical microphone confirmation and standby doorbell detection remain pending.
- Keep Connect 2 R002 as an opt-in investigation, with QV discovery, access/media trials and bounded diagnostic actions. No complete R002 hardware support is claimed.
- Retain one fresh shared-media photo from T+4 seconds after an accepted ring, private Media storage and the capture switch. **Known limitation:** acquiring media during a call can stop the indoor monitor and outdoor chime around five seconds after the press. Smartphone notifications/ringing through the official app continue. Automatic captures remain experimental; the capture switch can be turned OFF.
- Update the homepage with compatibility, installation and limitations, retaining the badge rows, section icons and ✅/❌ support matrix. Preserve all physical-output safeguards.

## 0.4.3-beta.13 - 2026-10-07

- Correct V1 FCM downlink timestamps: preserve epoch milliseconds instead of multiplying by 1,000. Retain freshness limits and reject missing, invalid or conflicting times; expose safe rejection reasons without exporting timestamps or payloads.
- Enable the existing Ring image capture switch and Last ring image for V1 entries with cloud notifications enabled. Capture defaults ON unless a saved OFF exists. Each accepted ring schedules one fresh shared local snapshot from T+4 seconds and uses the existing authenticated Media storage; rejected messages cannot trigger a photo.
- Keep cloud notifications opt-in and OFF by default, with local media and physical controls unchanged. Beta.12 received one FCM message but rejected it as stale; **accepted V1 ring delivery, automatic photos and coexistence with phone/monitor behavior still need hardware validation**. [Install, test and rollback](docs/release-043-beta13.md).

## 0.4.3-beta.12 - 2026-10-07

- Add optional experimental cloud doorbell notifications for Connect V1 / DES9900VDP. Enable them through **Reconfigure**; existing entries remain OFF. No Philips account, password or phone token is requested.
- Create an independent LT/FCM installation, filter notifications to the configured device and call event, reject stale deliveries and deduplicate repeated messages. Keep receiver credentials in HA private storage and expose only safe diagnostic metadata.
- Add bounded connection attempts, token-rotation handling and cleanup of this HA subscription, including pending cleanup after disabling. V1 media, microphone, snapshots and physical outputs remain local; Connect 2 local ring and the QV families are unchanged.
- Add offline protocol, encrypted FCM payload, lifecycle, privacy and HA API checks. **Actual cloud delivery and coexistence with the phone have not been validated on hardware.** Stable remains **0.4.2**. [Setup, validation and rollback](docs/release-043-beta12.md).

## 0.4.3-beta.11 - 2026-10-07

- Add an explicitly started, five-minute V1 doorbell experiment with automatic cleanup and a retained safe diagnostic report. Compare the existing control profile and the SDK stream-7 hypothesis manually; no permanent V1 ring support or automatic output/media action.
- Retain V1 start refusals independently of the last observation, preserve the beginning and most recent diagnostic events, and categorize decode failures without exposing exception text or payloads.
- Recover base discovery firmware separately from the SDK override in explicitly requested metadata. Preserve identity/transport selection and keep optional malformed metadata non-blocking.
- Add an opt-in R002 QV trial for the observed IDS9417AW discovery profile: fresh APK-compatible UDP discovery, trusted/pinned HTTPS stream-key authentication, then the APK's explicitly selected TCP 34567 media path. No TLS downgrade, port scan, cloud bootstrap or automatic UDT fallback.
- Reuse the shared QV video/audio, dedicated microphone socket, single-shot strike/gate controls and bounded live-session doorbell observer. Keep the R002 entry identity and existing investigation actions; enable video and outputs separately in reconfiguration. Physical R002 operation remains unvalidated.
- Add R002 access/certificate actions and safe transport/authentication/media diagnostics, plus synthetic endpoint, privacy, permissions, lifecycle and HA runtime tests. No standby doorbell support is claimed. R001/V1 protocols and the native CRC32C dependency remain unchanged. [Setup, tests and rollback](docs/release-043-beta11.md).

## 0.4.3-beta.10 - 2026-10-05

- Add experimental Connect 3 downstream audio and microphone controls using the official application's protocol. Preserve the shared video session and normalize audio into short WebRTC frames; microphone stop and cleanup do not stop another viewer.
- Add opt-in strike/gate buttons using a separately configured opening code. Each user action makes at most one physical send attempt, with no automatic retry; an uncertain result blocks further output on that session.
- Add an administrator-triggered, bounded doorbell observation action during an already open live video. Retain only safe metadata and relative timing. **Standby ring detection is not implemented.** Enrich audio, microphone, output and recent-session diagnostics.
- Validate Python 3.12/3.14, actual HA 2026.7.3/2026.9.3 APIs and synthetic bidirectional WebRTC cycles. Beta.9 live video was hardware-confirmed; the new beta.10 functions await the tester. R001/V1, R002 and CRC32C protocols/dependency are unchanged. [Install, test and rollback](docs/release-043-beta10.md).

## 0.4.3-beta.9 - 2026-10-05

- Fix Connect 3 media offsets using the APK's body-relative layout: restore the decrypted extension in place before selecting media bytes, including when media begins inside that extension. Keep independent size bounds and the existing encryption, stream profile and single-session lifecycle.
- Distinguish received media headers, accepted packets and rejected packets. Count setup and consumed rejected/partial reads, and include safe length/offset fields with the exact validation failure in downloaded diagnostics. No raw packets, images, credentials or keys are exported.
- Add synthetic overlap/decryption, fragmented-read, counter, privacy and cleanup regressions. The beta.8 tester confirmed authentication, TLS, setup and play; actual moving video with this fix still needs their next test. Legacy, R002, UDT, ring capture and CRC32C are unchanged. [Test and rollback](docs/release-043-beta9.md).

## 0.4.3-beta.8 - 2026-10-05

- Default experimental ring capture ON for compatible Connect 2 R001 entries without a saved preference; preserve saved OFF. Keep the existing T+4 s single snapshot, shared media session and authenticated Media storage.
- Add an administrator-triggered, single-attempt SCT/UDT handshake diagnostic from verified APK instructions, with an explicitly established endpoint, bounded reads, cancellation and cleanup. No scan, cloud, login, media transport fallback or physical command.
- Verify the unchanged firmware 469/470 query on the owner's Connect 2 and document the native LAN UDP endpoint path. Keep optional camera 18/0x12 source mapping experimental. Preserve Connect 3 beta.7 video, R002 diagnostics, CRC32C and all output safeguards. [Changes and rollback](docs/release-043-beta8.md).

## 0.4.3-beta.7 - 2026-10-05

- Add an opt-in Connect 3 live camera using the reconstructed QV setup/play protocol over verified TLS, bounded AES/SHA framing, H264 decoding and the existing Home Assistant WebRTC player. Multiple viewers share one session; last release, cancellation and unload stop it without reconnecting automatically.
- Keep stream keys internal and temporary. Check the actual media certificate before sending credentials; optionally configure a separately verified media pin. Retain the entry identity, local password, CGI pin and diagnostic actions.
- Distinguish the tester's confirmed beta.5 CGI authentication/key retrieval from beta.7 video, which remains experimental and awaits hardware validation. Audio, microphone, outputs, photos and local rings are not implemented for Connect 3.
- Add separate administrator-triggered, single-attempt legacy version/optional-camera diagnostics and an offline UDT evidence tool. No real-device experiment was run during development; these diagnostics never start automatically and do not replace the Connect 3 video path.
- Preserve beta.6 Media source/storage and existing private photos, legacy/R002 behavior, physical-output single-shot rules and the exact aiortc/CRC32C dependency. Add synthetic TLS/QV/H264, repeated cancellation, shared-session and actual-HA WebRTC tests. [Activation, limits and rollback](docs/release-043-beta7.md).

## 0.4.3-beta.6

- Add the WelcomeEye source in Home Assistant Media, its icon and access to existing photos without changing their private storage paths. Beta.7 starts from this release, commit `9ef0c439bd2c53578a5a2ebda7702ab6d470b90a`.

## 0.4.3-beta.5 - 2026-10-04 (candidate)

- Record the tester's successful Connect 3 discovery/decryption report; authentication and media are not yet hardware-validated.
- Add optional local import of the two installation-QR formats found in the Door Connect APK. Retain only the credential and private device binding; require a matching fresh discovery before sending an imported credential. No enrollment, cloud login, reset or guessed code.
- Add administrator-only `connect3_check_certificate`: one bounded TLS inspection without HTTP or credentials. Its optional SHA256 fingerprint is returned only in the action response and never automatically trusted or stored.
- Distinguish a device XML authCode refusal (`401`) from an HTTP challenge, TLS failure and invalid response. Report safe HTTPS stages, request counts and the last access/history authentication observation; never retain the stream key.
- Decode QV replies in the existing administrator-triggered R002 discovery action, using the shared decoder now verified against both applications' native libraries. Optional decoded metadata stays in the action response; no extra request, automatic port selection, R002 authentication or TCP framing change.
- Add actual loopback HTTPS tests with synthetic credentials and certificates. Preserve legacy behavior, the frontend, media/output restrictions and CRC32C dependency. [Details and rollback](docs/release-043-beta5.md).

## 0.4.3-beta.4 - 2026-10-01

- Add an explicitly selected Connect 3 / Philips Door Connect QV family, isolated from legacy and Connect 2 R002. Manual setup makes no network request; its provisional random identity survives address changes. Unknown families fail closed, including reload, reauthentication and reconfiguration.
- Implement bounded QV UDP discovery and the encrypted 520-byte record layout reconstructed from the supplied ARM64 library. Seven synthetic key-derivation vectors match execution of the original native mathematical functions. This is protocol evidence, not a hardware test.
- Add administrator-triggered local HTTPS CGI access verification and paginated picture-history metadata listing. Require an owner-provided local authCode and trusted TLS or an explicit certificate fingerprint. No cloud bootstrap, media key persistence, photo download, live stream, ring detector or physical command is added for Connect 3.
- Keep arbitrary record metadata, filenames, identifiers, credentials and key material out of standard diagnostics and entity attributes. Explicit detailed responses may remain in HA script traces and must be reviewed before sharing.
- Add parser, cryptography, configuration, permissions, privacy and cancellation tests, plus real Home Assistant API checks with mocked device I/O. Preserve existing legacy/R002 device protocols, frontend and CRC32C dependency. [Scope, installation, first test and rollback](docs/release-043-beta4.md).

## 0.4.3-beta.3 - 2026-09-30 (replacement requested by maintainer)

- Add explicit administrator-only `include_response` observation: one unchanged request per allowed type, one reader, up to 64 bytes, one absolute three-second network deadline. Preserve fragments on deadline; distinguish server EOF, deadline, size cap and network error.
- Compare provisional 10/12-byte layouts from the same buffer and retain beta.2 prefix validation for comparison. Enough bytes or a repeated type does not validate framing; both sufficient layouts remain ambiguous. The normal parser stays unchanged.
- Keep response/candidate bytes out of persistent summaries, diagnostics, sensor attributes, options and logs. HA script traces may retain explicit responses; review before public sharing.
- Use the four reported beta.2 prefixes as hardware evidence without invented body continuations. Add synthetic fragmented/EOF/deadline/cap/error/unload/privacy tests and actual HA permission/service checks. Preserve the certificate fix, reported working by tinymop21.
- Add the explicit administrator-only `r002_discover_qv` action: one app-derived UDP 5000 broadcast, receive on 5001/5003 for three seconds, retain only the configured device's responses. Raw datagrams require `include_response: true` and never enter standard diagnostics or logs. No retry, login, decryption or media connection.
- Include the deeper APK audit with source locations and remaining hypotheses. Advertised ports, CGI credentials and 32-byte QV media framing remain static findings, not R002 hardware confirmation or a replacement schema for TCP 8765.
- Replace the originally published beta.3 at the maintainer's explicit request. **Already installed beta.3? HACS → Redownload → 0.4.3-beta.3, then restart HA.** No production installation, real-device request, main/stable/CRC or media/physical-function change. [Actions and limits](docs/release-043-beta3.md).

## 0.4.3-beta.2 - 2026-09-28

- Preserve strict R002 parsing; expose exact rejection reasons and optional 12-byte response prefixes through an administrator-triggered probe. The `<HHHHI` interpretation remains provisional; this does not claim to fix types 14/15. Standard diagnostics, sensor attributes and logs exclude raw prefixes and ambiguous decoded values.
- Read certificate CN metadata with a bounded DER reader independent of deprecated X.509 serial tolerance. Report non-positive serials without rewriting certificates or suppressing warnings. Identification remains probable, never trust authentication.
- Add explicit TLS-only certificate recheck for existing R002 entries, plus privacy, permissions and synthetic certificate regressions. No new R002 media/output function, real-device request, legacy or CRC change.
- Software-gated diagnostic prerelease; hardware verification follows publication. [Procedure, limits and rollback](docs/release-043-beta2.md).

## 0.4.3-beta.1

- Experimental R002 investigation entry for DES9901VDP firmware V401.R002.A302.00.G0058.B002: conservative UDP-absence/TCP/TLS fingerprint, explicit confirmation, provisional identity preserved on address reconfigure, diagnostic sensor only. No R002 media, ring or output support is claimed.
- Explicit `welcomeeye_local.r002_probe` response service, limited to types 14/15/26/28, one request per connection, no retries, strict parser/deadlines/cleanup and metadata-only diagnostics/logs. No raw-payload option.
- Central device capability matrix across platforms and card; remove only known unsupported registry entries. V1 retains its media, audio, microphone, outputs and manual snapshots; its ring sensor, ring-capture switch and last-ring image are no longer created. Unknown legacy classification triggers one deferred reload.
- Preserve R001 behavior and the exact native CRC32C/aiortc dependency from 0.4.2. Output commands remain single-shot. No physical relay was tested.
- Document APK Java/JNI evidence, remaining R002 hypotheses, passive capture and hardware-test procedures. Automated synthetic tests and actual HA API smoke checks do not constitute R002 hardware validation.
- Stable 0.4.2 and main are not modified; this is a prerelease from the feature branch.

All notable changes to this project will be documented in this file.

## 0.4.2 - 2026-09-24

- Promote the corrected `0.4.2-beta.4` implementation to stable at the maintainer's request. Device protocols and media behavior are unchanged.
- Automatic ring photos remain **experimental and opt-in**: enable **Capture sur sonnerie / Ring image capture**. One fresh capture starts at or after T+4, updates **Last ring** and saves to authenticated HA **Media → WelcomeEye**. The latest Connect 2 field check confirmed the image and its saved JPEG after enabling the switch.
- Include the **Photo** card button, separate manual snapshot entity, five controls on one row and automatic dashboard resource registration. Restart HA and fully reload the frontend after updating. YAML-managed resources remain manual.
- Preserve validated Connect 2 features and V1 video, microphone, strike and gate support. **Local V1 doorbell remains unsupported.** Native monitor-photo loss after prior video use remains under investigation.
- **CRC32C correction, republished in 0.4.2 at the maintainer's request:** install the hash-pinned `aiortc 1.15.0+welcomeeye.crc1` derivative. Its single SCTP CRC import uses the native `crc32c 2.9.post0` dependency available for musl. No warning suppression, binary in the integration, runtime module injection or protocol change. The original Google package is no longer imported by this aiortc build.
- Validated through Home Assistant's dependency installer on x86_64/aarch64 musl, glibc and an isolated QNAP container: CRC vectors/concurrency, all 72 upstream SCTP tests and three synthetic bidirectional media/DataChannel cycles. Diagnostics report the checksum implementation actually loaded. See [native CRC correction](tools/crc32c/AIORTC-DERIVATIVE.md).
- **Already on 0.4.2? Choose HACS → Redownload → 0.4.2, then restart HA** to install the corrected dependency. The unchanged version number may not trigger an automatic update notification. No new physical microphone/intercom test is claimed by the synthetic validation.
- Update stable badges, installation instructions and publication checks. See the [promotion evidence and limits](docs/stable-042.md).

## 0.4.2-beta.4 - 2026-09-24

- Add a persistent **Capture sur sonnerie / Ring image capture** switch, **OFF by default**, including upgrades without a saved preference. OFF leaves supported ring events and the five-second binary-sensor pulse intact and schedules no photo. ON retains T+4, one acquisition, no photo retry loop and the shared media session.
- Consolidate the fresh-image backend and add `welcomeeye_local.capture_snapshot` with HA entity permissions and optional response data. Manual captures update a separate `image.<device>_last_snapshot`; automatic captures retain `image.<device>_last_ring`. Failure does not replace a previous successful image with stale data.
- Save captures into the configured private HA Media directory, with local-time names, an opaque device folder, collision protection and atomic publication outside the event loop. No `/config/www`, public URL or surprise retention. A Media failure preserves the in-memory image and exposes a sanitized `save_error`.
- Add a Photo control to the card; all five controls stay on one row, including on narrow cards. Photo preserves an existing live viewer, sound and microphone. Automatic capture remains controlled by its separate HA switch. Distinguish confirmed save, storage failure and permission failure. Photos are stored under **WelcomeEye** in Home Assistant's local Media directory.
- Fix frontend lifecycle defects: pending opens, canceled ICE/HLS waits, stale callbacks, microphone attach/detach races, failed DataChannel cleanup, disconnected controls and fullscreen errors. Keep WebRTC/HLS, background cleanup and single-attempt physical-output behavior; no automatic output replay.
- Mark **V1 local doorbell unsupported** after hardware trials found no usable local ring event despite an authenticated, stable `0/3/0` listener. Disable that unsuccessful listener by default. A cloud path is possible but unproven. Retain the validated V1 media, microphone, strike and gate paths. The tester confirmed physical V1 gate operation on 2026-09-24; this does not claim new beta.4 hardware tests.
- Document the DES9901VDP firmware variant without UDP 1500 as unsupported and separate from this work. CRC32C runtime/packaging is unchanged: no warning suppression, native binary or monkey patch.
- Add Python capture/storage/persistence/lifecycle regressions and dependency-free Node frontend tests. Software results belong to the [beta.4 audit](docs/audit-beta4.md); earlier hardware and historical test counts are identified separately. **Prerelease for testing: new beta.4 physical validation is pending.** No physical output is triggered by automated tests. Stable remains `0.4.1`.
- **2026-09-24 replacement explicitly requested by the maintainer:** replace the already published beta.4 tag and ZIP with this single-row card correction. Existing beta.4 installations must use HACS **Redownload / Retélécharger**, then restart HA and fully reload the frontend. Other published tags remain unchanged.

## 0.4.2-beta.3 - 2026-09-23

### Snapshots expérimentaux

- J'ai ajouté une image automatique après chaque sonnerie reconnue : l'événement de sonnerie reste immédiat, puis une seule acquisition de photo fraîche démarre à partir de T+4 secondes, via la session média partagée.
- La dernière image est disponible dans `image.<device>_last_ring` et annoncée par `welcomeeye_local.ring_image`. Elle reste en mémoire : aucun fichier automatique dans `/config/www`, aucune URL publique. Une erreur de capture ne republie pas une ancienne photo comme nouvelle.
- Deux essais consécutifs au repos sont validés sur Connect 2 : le moniteur conserve sa photo native et HA obtient sa propre nouvelle image. **Les snapshots restent expérimentaux.** Après utilisation puis fermeture de la vidéo HA, une photo native manquante a été observée, y compris avec le code précédent sans snapshot automatique. Ce cas reste à corriger ; les sonneries vidéo ouverte et la validation V1 restent à réaliser.
- La récupération directe de la photo native du moniteur n'est pas résolue : cette bêta prend une nouvelle photo locale. Les snapshots manuels attendent également une nouvelle image sans retourner une ancienne JPEG du cache.

### CRC32C : correctif natif préparé et validé, déploiement upstream nécessaire

- J'ai identifié la cause du warning sur les runtimes HA musl et préparé un correctif du builder Home Assistant pour produire une wheel native, sans réutiliser une wheel Python en cache. Il est validé en CI sur x86_64 et aarch64 avec CRC32C, SCTP/DataChannel, audio et vidéo synthétiques.
- **Ce correctif de packaging n'est pas encore déployé par Home Assistant. Cette bêta ne remplace pas le backend CRC installé : le warning peut donc toujours apparaître.** Le dernier contrôle du HA utilisé pour les essais confirme encore `google-crc32c 1.8.0`, backend Python, extension native absente.
- Ajout de diagnostics sur le backend, la version et l'extension réellement disponibles. Aucun masquage du warning, pin inefficace, binaire embarqué ou monkey patch. Le patch et les propositions upstream sont prêts, mais non soumis.

### Installation et validation

- Prérelease uniquement ; `0.4.1` reste stable. Sélectionner `0.4.2-beta.3` dans HACS, redémarrer HA puis recharger complètement le navigateur ou l'application Companion.
- 71 tests logiciels, compilation Python 3.12/3.14, HACS, Hassfest et API ImageEntity réelle validés pour la candidate. Les commandes physiques restent à envoi unique, sans retry automatique. Aucun changement du protocole d'ouverture, du chiffrement ou de la fermeture des sessions dans cette bêta.

## 0.4.2-beta.2 - 2026-09-16

- Re-enable the existing Connect 2 local doorbell listener on identified WelcomeEye Connect V1 / DES9900VDP devices for field testing. The V1 uses the same authenticated `0/3/0` listener, keepalives and existing `510 -> 14854 / reportAlarm` decoder; no new subscription command, alarm mapping or physical-output packet is introduced.
- Mark V1 local doorbell support as **in development**. Receipt of a real V1 doorbell press is not yet hardware-validated and will be checked on the tester's development Home Assistant instance before any stable promotion.
- Keep the `Sonnette` binary sensor active for five seconds after each distinct decoded ring on both Connect 2 and V1. A second distinct ring restarts the five-second display window; duplicate deliveries remain deduplicated.
- Preserve immediate `welcomeeye_local.ring` events for each distinct ring. If the listener disconnects during an already-received pulse, the visible five-second state is retained until expiry without masking idle listener availability afterward.
- Add privacy-safe trial attributes and 17 targeted offline tests for listener reuse, the five-second pulse, duplicate/non-ring filtering, shutdown and session ownership. Python 3.12/3.14, Hassfest and HACS validation passed on the trial branch before publication.
- No video, microphone/talkback, encryption or physical-output command behavior is changed. Door/gate commands remain single-shot and are never automatically retried.

## 0.4.2-beta.1 - 2026-09-16

- Automatically create the WelcomeEye JavaScript module in Home Assistant dashboard resources and update its version at startup. Load saved resources first so an existing manual entry is reused.
- Keep one resource for the bundled card, correct its module type and remove only duplicates of the same relative WelcomeEye URL. Preserve other cards and external URLs.
- Declare the Lovelace startup dependency. Resource registration failure does not stop the integration; the existing frontend loader remains available. YAML-managed resources are not modified and may still need manual configuration.
- Add isolated resource migration tests, including restart, upgrade, concurrent registration, duplicate cleanup and failure handling. No video, audio, microphone, doorbell or physical-command protocol changes.
- Prerelease; 0.4.1 remains the latest stable version. Restart HA after updating, then fully reload the browser or Companion app frontend.

## 0.4.1 - 2026-09-16

- Promote the tested 0.4.1-beta.4 runtime to stable without changing the device protocol or command behavior.
- Connect V1 live video and physical door strike confirmed by the tester. V1 gate and microphone remain unverified; local V1 doorbell remains disabled. Connect 2 support is retained.
- Includes the V1 startup/JPEG fixes, session cleanup, H264 recovery and WebRTC/HLS fallback improvements from the 0.4.1 prereleases.
- Document mandatory dashboard resource registration: `/welcomeeye_local/welcomeeye-card.js?v=0.4.1`, type JavaScript module, followed by a full frontend reload.
- Validation inherited from beta.4: 198 tests and 3 subtests passed, plus 45 targeted simulated command checks. No automatic output retry.

## 0.4.1-beta.4 - 2026-09-16

- Fix two reproduced V1 video failures: omit the optional stream-mode query that caused remote TCP closure on the tester's device, and isolate JPEG conversion in a reusable single-threaded context before handing frames to WebRTC.
- Hardware check on the tester's V1: three consecutive live sessions with an advancing clock, including over two minutes continuously; clean HA shutdown after each, no H264 errors.
- Add a privacy-safe media-worker stack location to diagnostics. Preserve profile 16/1/2, Start/Stop AV, command payloads, encryption and output mapping.
- Strike/gate commands reviewed and tested with simulated sockets only: original media session, at most one TLV 505 attempt per action, no automatic replay. Physical outputs and V1 microphone remain unverified.
- Validation: 198 tests and 3 subtests passed. Prerelease; 0.4.0 remains the stable Connect 2 release.

## 0.4.1-beta.3 - 2026-09-16

- Recover Connect 2 H264 decoding after an invalid packet using session-local SPS/PPS at the next real IDR, including when that IDR does not repeat the parameters. Keep the invalid-packet warning visible.
- Cancel pending STUN transactions before closing WelcomeEye ICE transports and on transport loss. Scope the fix to this integration's peer connections; add a cancellation counter and SDP candidate type/protocol diagnostics without addresses.
- Fall back to Home Assistant's HLS player when the card's WebRTC connection fails or times out. The microphone is unavailable in fallback mode; explicit strike/gate buttons remain available. Closing the card removes the player; HA controls its HLS source idle timeout.
- No device protocol, profile, encryption or physical-command changes, and no automatic output retry. V1 remains experimental; its remote TCP disconnection is not resolved by this release. Field testing of these fixes is still required.

## 0.4.1-beta.2 - 2026-09-15

- Experimental V1 live-video fix; 0.4.0 remains stable for Connect 2.
- Preserve the same active V1 session across empty two-second receive polls, within the existing ten-second live idle budget. A three-second gap followed by video previously closed the session after two seconds; new decoded frames now resume without reconnecting.
- Distinguish a clean receive timeout from keepalive write failure. EOF, reset, partial-packet failure and prolonged silence still terminate the session. No new connection or output retry.
- Preserve the last session that received video across subsequent discovery failures, with per-session received/decoded frame counters, transport state, V1 receiver rejection counters and relative timing. No private addresses, identifiers or raw payloads are exported.
- Keep V1 profile 16/1/2, H264, codecs, Start/Stop AV, encryption and physical-command builders unchanged. A command queued during the simulated pause is attempted exactly once on its original session.
- The tester's frozen image and reported ConnectionError are not yet physically resolved or explained by this timeout fix. V1 remains experimental; microphone and physical outputs still require field validation.

## 0.4.1-beta.1 - 2026-09-15

- Experimental V1 diagnostic release; 0.4.0 remains the stable release for Connect 2.
- Revoke media availability before waiting for worker shutdown. Reject acquisition of a worker whose stop is already requested; never create a second worker or replay an output command.
- Make repeated release of an absent consumer lease a no-op, preserving the original acquisition failure.
- Continue WebRTC track, media and peer cleanup after a microphone cleanup exception.
- Preserve the initial microphone error separately from cleanup errors. Distinguish transport failure, timeout, device refusal and an explicitly unsupported format in the card message.
- Add payload-free diagnostics for worker stage, stop request, shutdown duration/failure stage, WebRTC cleanup phase, live transport framing and the actual TLV 332 format response.
- Validation: 177 tests and 3 subtests passed. The original hardware stall remains unproven; V1 microphone and physical output operation still require field validation. No profile, H264, encryption or physical-command packet changes; no automatic TLV 505 retry.

## 0.4.0 - 2026-09-15

- Promote 0.4.0-beta.1 to **stable for Philips WelcomeEye Connect 2**, following the owner's confirmation of microphone operation on real hardware.
- Include the bundled intercom card with WebRTC video, speaker, microphone toggle, strike and gate controls. Keep the screenshot and working Connect 2 YAML in the configuration documentation.
- Require HTTPS with a trusted certificate and microphone permission for browser/Companion dashboard microphone access; local HTTP does not provide a secure context.
- **Connect V1 / DES9900VDP remains experimental.** V1 microphone, physical output operation and intermittent connection failures still need field validation; local V1 doorbell remains disabled.
- Release promotion only: runtime changes are limited to version metadata. Media profiles, protocol, encryption, session handling and single-shot output safety are unchanged from the published beta.

## 0.4.0-beta.1 - 2026-09-15

- Add the bundled WelcomeEye intercom card: explicit WebRTC video opening/closing, speaker and microphone toggles, strike/gate buttons using the existing HA button services and permissions.
- Implement the APK LT microphone path: protected 331 start/stop, negotiated 332 response, raw 97/98 G.711 frames on the original media connection. Support confirmed 8 kHz mono A-law / mu-law formats; reject unsupported formats.
- Consume the inbound WebRTC audio track, resample and encode it, serialize socket writes, enforce one microphone owner, and stop on cancellation, session closure, lost control channel or expired heartbeat. Never persist microphone audio.
- Invalidate failed pre-authentication discovery observations on transport failure. Preserve the existing single TCP-refusal recovery; introduce no generic connection or output retry. Make the login receive deadline effective inside partial/padding reads.
- Respect the APK's two-second V1 reopen delay after stopping a session. Preserve profile 16/1/2, H264, downstream audio, ring handling, output mapping, encryption and Start/Stop AV packet builders.
- Expose redacted connection phases, endpoint source, invalidation reason, acquisition timings and microphone counters. Align manifest and diagnostics version.
- Keep RC2's regular HA HLS camera available; the new interactive card uses its own authenticated WebRTC signaling.
- Connect 2 microphone operation confirmed on real hardware by the device owner on 2026-09-15. Add the owner's intercom screenshot and working card YAML to the configuration documentation.
- Experimental prerelease. V1 microphone and output operation and the tester's intermittent discovery failure still require field validation. No physical output was triggered during development.

## 0.3.1-beta.9 - 2026-09-15

- Route the Home Assistant camera frontend through the existing `stream_source()` / Stream-HLS path instead of advertising the integration's native WebRTC handler.
- This transport change follows a real enterprise-Wi-Fi field test: beta 8 media/H.264 stayed healthy while WebRTC remained stuck in ICE `checking` with STUN available and no TURN; disabling native WebRTC immediately made the same WelcomeEye stream work through Home Assistant's HTTP stream path.
- No TURN service, extra container, external relay, firewall change or additional installation is required for this beta.
- Keep the complete native WebRTC implementation in the codebase but dormant so it can be re-enabled later when an automatic, proven transport-selection path is available. Beta 9 intentionally favors compatibility over lowest-latency viewing.
- Keep the existing loopback MPEG-TS proxy, bounded buffers, media lifecycle and `http_stream_release` cleanup unchanged. Initial HLS buffering can take a few seconds before playback stabilizes.
- Add diagnostics identifying `frontend_transport=home_assistant_stream` and `native_webrtc_advertised=false` so field reports clearly distinguish beta 9 from the beta 8 ICE path.
- Keep Connect 2 media/control/doorbell behavior and every V1 protocol, output-safety, 5009/5005 teardown, H.264 recovery and doorbell-standby rule unchanged.
- Add beta 9 regression checks for the disabled native-WebRTC advertisement, retained Stream source/MPEG-TS lifecycle and manifest/diagnostics version alignment.

## 0.3.1-beta.8 - 2026-09-15

- Close PyAV containers and HTTP writers in finally blocks; make pipeline close idempotent. Continue shutdown cleanup after failures and report them, including partial startup cleanup.
- Guard WebRTC negotiation and callbacks against removed/replaced viewers; retain cleanup tasks across cancellation, await timeout/offer tasks on unload, bound PC close, and remove listeners.
- Preserve uncertain physical-output messages across the Home Assistant executor. One 505 attempt per accepted action, no replay/reconnect of an output, and the three-second cooldown remain unchanged.
- Add worker exit stage/reason, pending-output-at-exit, Stop AV/session stop/TCP state, retained codec counters, and separate WebRTC/ICE/STUN/TURN diagnostics. Arbitrary exception text is excluded from downloads.
- Add the native zero-payload session-stop TLV 5005 to authenticated V1 media teardown, after existing 5009 and before TCP close. Native analysis did not demonstrate a mandatory 5010 wait. Physical release/busy resolution remains unverified.
- Recover V1 H264 after decoder reset when the next IDR omits SPS/PPS, using bounded cached parameters. Normal Connect 2 decoding and all media framing remain unchanged.
- Test the actual aioice mDNS SRV packet path after the existing beta7 preload; keep dynamic DNS loading enabled. Add Python 3.12/3.14 compilation, real aiortc/PyAV, lifecycle, delayed-reply and stress coverage.
- V1 local doorbell remains standby; no talkback/UI development or deployment is included.
- Final validation: **135 tests plus 3 subtests** pass on Python **3.12.14** and **3.14.7**; compilation, HACS and Hassfest are green. Physical V1 relay/busy-state checks and real TURN relay traversal remain pending.

## 0.3.1-beta.7 - 2026-09-14

- Preload dnspython handlers for the exact mDNS cache-flush class (`IN | 0x8000`, class 32769) in Home Assistant's executor before WebRTC platform setup, preventing the `CLASS32769.SRV` / `ANY.SRV` dynamic-import warnings observed on Home Assistant 2026.9.x / Python 3.14.
- Keep dnspython dynamic loading enabled globally; beta 7 warms the exact classes instead of disabling runtime loading as a process-wide workaround.
- Treat PyAV `InvalidDataError` from an H.264 access unit as recoverable media corruption: drop that access unit, recreate only the H.264 decoder, discard dependent P frames, and resume from a later V1 I/key frame without closing the TCP/media session.
- Do not hide unrelated failures: unexpected decoder/application exceptions still propagate normally.
- Preserve the beta 5/6 V1 output architecture and safety rules. TLV 505 remains single-shot on the existing `16/1/2` media session; decoder recovery does not open a second reader, transfer a pending command, or send another output request.
- While a sent TLV 505 is waiting for TLV 506, treat only a completely clean V1 OWSP-header timeout as idle time on that exact authenticated session. The guard is disabled as soon as the command resolves or fails; normal V1 and Connect 2 timeout behavior is unchanged outside that window.
- Add tester-specific regressions in which one TLV 505 is followed by either an H.264 decoder failure or a clean media-idle interval, then a later TLV 506 is accepted on the same session with no second TLV 505.
- Add an actual V1 hub-worker regression with real PyAV decoding: after the command send, inject a decoder failure, recover from a fresh keyframe and accept a later TLV 506 without replacing the session.
- Keep beta 6 stale-discovery recovery unchanged. If the original session genuinely closes after TLV 505 was sent, the command remains uncertain and is never replayed on a replacement session.
- Validate the final candidate with **101 tests plus 3 subtests** on both Python **3.12** and **3.14**, using PyAV 17.0.1 and dnspython 2.8.0. HACS and Hassfest are green on the stability branch.
- Connect 2 behavior and the V1 doorbell standby state remain unchanged. Physical V1 strike/gate actuation and post-command video continuity still require real-hardware confirmation.
- See `docs/v1-stability-beta7.md` for the evidence, test matrix and hardware validation procedure.

## 0.3.1-beta.6 - 2026-09-14

- Refresh a stale cached discovery endpoint once when the advertised WelcomeEye TCP port actively refuses a connection. The cache is invalidated, discovery is repeated once, and the TCP connection is retried before login.
- Keep physical output safety unchanged: the discovery/TCP recovery happens before login and before any TLV 505 output packet can be built or sent. Door-strike and gate commands remain single-shot and are never automatically retried.
- Add privacy-safe counters for discovery cache invalidations and connection-refused rediscoveries.
- Preload dnspython record handlers through Home Assistant's executor before platform setup so WebRTC/mDNS does not dynamically import DNS record classes on the event loop.
- Align downloadable diagnostics and the manifest on `0.3.1-beta.6`.
- Keep the hardware-validated V1 video path, beta 5 live-channel `16/1/2` output routing, Connect 2 behavior and the V1 doorbell standby state unchanged.
- Continue the beta 6 V1 local-doorbell investigation in `docs/v1-doorbell-beta6.md`; the presence of TLV 510/OWSP parsing support in the LT stack does not yet demonstrate a complete local V1 doorbell path.
- Add offline regression coverage for stale-discovery recovery, bounded retry behavior and startup DNS preloading. HACS and Hassfest validations are green on the beta 6 branch.

## 0.3.1-beta.5 - 2026-09-14

- Match the official protected V1 output path: the encrypted TLV 505 request is now sent on the active **16/1/2 live media channel** instead of a dedicated `0/3/0` control session.
- Route V1 output 0 (door strike) and output 1 (gate) through the existing media worker. Reuse active viewers, borrow the normal media lifecycle when no viewer is present, and keep the existing Stop AV cleanup.
- Keep the media worker as the only reader/writer for its socket; TLV 506 confirmation is observed by that worker rather than by a second socket reader.
- Keep one physical send attempt per accepted action, the three-second cooldown, and no automatic retry after timeout, partial send, decode failure or uncertain confirmation. A command is never transferred to a reconnected session.
- Treat a positive TLV 506 acknowledgement as protocol confirmation only, not proof that the physical relay operated.
- Keep Connect 2 command routing and the hardware-validated V1 video path unchanged.
- Keep V1 doorbell detection on standby. The official LT application exposes a cloud push-registration path, but no reliable local V1 subscription sequence is shipped in this release. Connect 2 local alarm handling remains unchanged.
- Keep diagnostics compact and privacy-safe; no credentials, device identifiers, private addresses, raw packets, cloud push tokens, media payloads or alarm payloads are exported.
- Validate the final candidate with **86 tests plus 3 subtests**, including the actual V1 media worker with real PyAV decoding while a single output request is issued on the same simulated session. HACS and Hassfest are green on final candidate commit `a5fe208`.
- Physical V1 strike/gate actuation, video continuity during the command and hand-back to the official application remain to be confirmed on real hardware.
- See `docs/v1-control-events-beta5.md` for the technical evidence and remaining manual checks.

## 0.3.1-beta.2 - 2026-09-13

Connect V1 fixes derived directly from the first beta 1 hardware diagnostics.

- Accept the real V1 terminal-video framing observed on hardware: TLV 99 may use a 12-byte metadata record and terminal TLV 100/101 may declare a short length (observed value: 1) while the complete Annex-B H.264 image occupies the remainder of the already-complete OWSP packet.
- Consume that terminal OWSP remainder only when the same packet first contains a recognized 12- or 16-byte V1 video metadata record, the remaining payload is within the 1-MiB media bound and begins as Annex-B H.264. No arbitrary prefix/header bytes are stripped.
- Keep the 16-byte metadata sequence/size validation when available; treat the observed 12-byte metadata form as opaque rather than inventing undocumented fields.
- Keep fragment TLVs 103/106/107/108 explicitly unsupported and discarded; no speculative reassembly was added.
- Add real-PyAV regression coverage reproducing the hardware shape (12-byte TLV 99 + short terminal TLV 100/101 + Annex-B OWSP remainder) and verify the complete I/P sequence reaches JPEG decoding.
- For V1 output control, keep the existing ring-listener pause/release barrier and add a bounded 1-second hardware-settle interval after confirmed listener release before opening the one-shot control session.
- The settle interval is not a retry: the door-strike/gate request is still sent at most once per accepted action. If the control session cannot be opened, `request_send_attempt_count` and `request_sent_count` remain zero.
- Add privacy-safe diagnostics for the V1 settle wait count/requested/elapsed duration and correct the internal diagnostic version to `0.3.1-beta.2`.
- Connect 2 media bytes, output behavior and the shared Home Assistant WebRTC path remain unchanged.
- Microphone / two-way audio remains **not validated** on hardware.
- Validate with **76 tests plus 3 subtests**, including real PyAV JPEG decoding, V1 transport/routing, V1 ring/control coordination and Connect 2 regressions. HACS and Hassfest validations are green.
- Physical validation on the real V1 is still required before considering the video and output-session fixes confirmed.

## 0.3.1-beta.1 - 2026-09-13

Connect V1 coordination, bounded OWSP reception and complete-video routing candidate.

- Serialize ring-session publication and control pauses: an output session can start only after the ring worker has closed and abandoned its session. An already disconnected listener yields immediately.
- Resume the listener from command cleanup after success, send/confirmation failures or pause timeout; keep the command mutex releasable even if diagnostics or cleanup fails.
- Prevent duplicate ring workers and stale connected-state callbacks during intentional pauses. Refused authentication and UID mismatches remain terminal until integration reload.
- Fail safely if socket release cannot be confirmed: do not send an output command or reconnect alongside an uncertain control session.
- Add count/boolean diagnostics for pause, release, resume, actual reconnection, active sessions and keepalives. Count attempted sends separately from completed sends.
- Retain beta 13 zero-padding/idle-timeout handling, beta 14 discovery caching and V1 Start/Stop AV.
- Add V1-only structural video diagnostics before TLV parsing, including incomplete OWSP reads, lengths, bounded H.264 signature positions and native terminal-boundary comparisons. No media payloads, raw timestamps or identifiers are exported.
- Do not introduce a speculative TLV 97 video parser: the examined native SDK uses 97 as eight-byte audio metadata. Connect 2 video decoding and output session selection remain unchanged.
- On authenticated V1 media sessions only, retain partial OWSP bytes across intermediate socket timeouts, maintain keepalives, and enforce 6-second inactivity / 20-second total / 1-MiB bounds. Never parse incomplete payloads or reuse a reader after a failed partial read.
- Route V1 video metadata separately from complete 100/101 images. Match the native terminal OWSP boundary only when same-packet metadata corroborates its size; require fresh metadata and exact image size before passing unchanged Annex-B bytes to the existing pipeline.
- Preserve native I/P flags and sequence handling; do not promote audio metadata, unknown TLVs or isolated video fragments to H.264. Fragment reassembly remains unsupported pending sufficient validation evidence.
- Validate with 71 offline tests, including the original 38, actual PyAV decoding to JPEG through the V1 worker, slow reception, byte-identical Connect 2 video/audio inputs, and malformed/incomplete data. See `docs/beta15-v1-video-fix.md` for evidence, limits and the pending hardware protocol.
- Physical output commands are still sent at most once per accepted user action, with the existing three-second cooldown. Hardware validation is pending; nothing is deployed by these tests.

## 0.3.0-beta.14 - 2026-09-13

Connect V1 output-control priority over the persistent doorbell listener.

- The V1 doorbell listener now temporarily releases its authenticated `0/3/0` control session before an explicit door/gate command.
- Output control waits for the listener to acknowledge that it has yielded the channel, opens its one-shot control session, sends the requested unlock packet exactly once, then closes that session before the doorbell listener reconnects.
- The persistent listener reconnects automatically after control completes, including when the control attempt fails before sending a command.
- Added privacy-safe diagnostics for control-triggered listener pauses and pause timeouts.
- No unlock or gate command is automatically retried.
- Video transport/decoding is unchanged from beta 13; beta 12 Stop AV and discovery caching are retained.

## 0.3.0-beta.13 - 2026-09-13

Connect V1 doorbell listener stability fix.

- Keep the authenticated V1 doorbell control session alive when `Session.read()` times out after consuming native zero-length OWSP padding frames.
- Treat those zero-padding timeouts as idle activity instead of a broken connection, so the listener can reach its normal keepalive cycle instead of reconnecting every few seconds.
- Preserve the existing 35-second liveness guard for a genuinely silent/dead connection.
- Added privacy-safe diagnostics for listener timeouts and timeouts that followed zero-padding activity.
- Retains beta 12 Stop AV/discovery-cache behavior and all existing no-retry safety rules for unlock/gate commands.

## 0.3.0-beta.12 - 2026-09-13

Graceful Connect V1 media teardown and discovery reuse.

- Reverse-engineered the native `stopGetVideoStream()` path in `libglnkio.so` and added protected **Stop AV** TLV **5009** / response **5010**.
- Any V1 media session that successfully sent Start AV now sends Stop AV before its TCP connection is closed, including failed WebRTC/media startups. This prevents the V1 from remaining busy after a failed preview.
- Media shutdown now wakes a blocked reader without destroying the socket write side, giving the worker a chance to send Stop AV cleanly.
- Successful UDP discovery results are cached for the Home Assistant process and shared by media, doorbell and output-control sessions. Ring/media/control workers no longer rediscover the same configured device for every connection.
- Discovery is serialized so concurrent workers cannot send overlapping UDP discovery bursts to a fragile V1.
- Added privacy-safe Stop AV and discovery cache/request diagnostics.
- No unlock/gate command is retried automatically.

## 0.3.0-beta.10 - 2026-09-13

Native Connect V1 / LT Start AV implementation.

- Reverse-engineered `libglnkio.so` `DataChannelIOCtrl::startGetVideoStream()` and implemented the protected native **Start AV** request TLV **5007** and response TLV **5008**.
- The V1 Start AV request now reproduces the SDK's 60-byte protected payload: three LT profile nonces, AES-128-CFB encryption of device time plus `channel/stream/mode/reserved`, RC4 with the device UID, and OWSP framing.
- Added validation and decoding of the protected 5008 response, including the native device-time/result fields and LT nonce checks.
- Identified Connect V1 devices now send Start AV on the APK-confirmed `16/1/2` live profile before waiting for video, while retaining the stream-mode query used by the Java LT player.
- Removed the beta 9 preview-time I-frame request: APK analysis shows `needIFrame` belongs to video recording rather than normal live preview.
- Added privacy-safe diagnostics for Start AV request/response counts, decode failures and result code. Raw protocol/media payloads remain excluded.
- Connect 2 media handling and beta 8 Home Assistant ICE/STUN/TURN WebRTC behavior are unchanged.

## 0.3.0-beta.9 - 2026-09-12

Targeted Connect V1 / LT protocol compatibility pass.

- Re-analyzed the supplied APK's dedicated `QvLtPlayerCore` path and confirmed the legacy live profile is logical channel 1 mapped to wire channel 16, stream 1, mode 2.
- Reproduced the APK's immediate post-authorization `sendManuData(initTCGetBitStrMode())` request (`01 04 03 00`) for identified V1 devices.
- Added one media-only I-frame request (`01 04 0B 00`) after a V1 announces its 352×288 H.264 format. No door/gate command is sent or retried.
- Once a V1 is recognized, stop cycling speculative media profiles and keep the APK-confirmed 16/1/2 path for a longer startup window.
- Inspect every non-audio top-level TLV for structural H.264 and allow an unknown V1 TLV to become video only when it contains valid H.264 framing.
- Added privacy-safe counters for every top-level media TLV and all H.264-bearing TLV IDs.
- Added V1 manufacturer-query diagnostics including response command/subcommand and stream-mode mapping without retaining manufacturer payloads.
- Added transport framing diagnostics for media and doorbell sessions: read/keepalive counts, invalid big-/little-endian length interpretations and whether the invalid frame followed a keepalive. Raw frame bytes are never retained or exported.

## 0.3.0-beta.8 - 2026-09-12

Remote/mobile WebRTC connectivity fix.

- Fixed server-side WebRTC explicitly disabling all ICE servers with `iceServers=[]`, which could leave remote iPhone/Safari viewers stuck in `connecting` while LAN viewers worked.
- WebRTC now reuses Home Assistant's current `web_rtc` ICE configuration for every viewer, including the default Home Assistant STUN servers and any user- or integration-provided TURN relay.
- ICE server information is refreshed for every new viewer so short-lived relay credentials can be used without being cached by the integration.
- Increased the unconnected viewer grace period from 25 to 45 seconds and the initial WebRTC negotiation timeout from 22 to 30 seconds for mobile networks.
- Added privacy-safe ICE diagnostics: ICE connection/gathering/signaling state, STUN/TURN availability, and local/remote candidate types and protocols.
- ICE candidate addresses, ports, server URLs and TURN credentials are never included in downloadable diagnostics.
- WelcomeEye media decoding, output controls, doorbell support and beta 7 V1 compatibility logic are unchanged.

## 0.3.0-beta.7 - 2026-09-12

Legacy media, doorbell and device-model compatibility update.

- Added privacy-safe H.264 detection on media TLVs 97/99/100/101, including Annex-B and AVCC framing diagnostics.
- Legacy TLVs 97/99 can now be promoted to video when their payload is structurally identified as H.264; Connect 2 TLVs 100/101 remain supported unchanged.
- Added diagnostics for H.264 NAL types, IDR detection, framing, TLV 97/99 counters and the last announced stream format.
- Doorbell listener now tolerates legacy media TLVs instead of disconnecting.
- Added vendor-confirmed ring/call alarm types 7 (doorbell), 19 (call) and 47 (call from), while retaining type 14 observed on Connect 2.
- Doorbell diagnostics now include exact safe error message/stage, top-level and inner TLV counters, alarm-type counters and decode failures.
- Added automatic device-model recognition: 352×288 legacy media is identified as **WelcomeEye Connect V1** and the validated 720×576 signature as **WelcomeEye Connect 2**. The detected model is persisted and updates Home Assistant's device registry.
- Media payloads, alarm payloads, credentials, UID, private IP, SDP and ICE candidate values remain excluded from diagnostics.

## 0.3.0-beta.6 - 2026-09-12

Doorbell support and experimental multi-profile media compatibility update.

- Added local doorbell/ring detection through a dedicated control-session listener.
- Added the **Sonnette** binary sensor and `welcomeeye_local.ring` Home Assistant event.
- Added automatic media-profile probing for devices that return TLV 203 but no usable video TLV 100/101.
- Added compatibility profiles derived from the WelcomeEye/Qv SDK while keeping the validated Connect 2 profile first.
- A working media profile is preferred for subsequent sessions.
- Added `selected_media_profile`, current profile, profile attempts and video packet counts to downloadable diagnostics.
- Added safe protocol error details to media diagnostics and output-control errors.
- Media-profile probing never sends door/gate output commands.
- Intended to test video support on WelcomeEye Connect V1 / DES9900VDP.

## 0.3.0-beta.5 - 2026-09-11

WebRTC and media diagnostics update for compatibility testing.

- Added privacy-safe WebRTC stage tracking from offer receipt through answer delivery and peer connection state changes.
- Added the WebRTC failure stage and exception type to downloadable diagnostics.
- Added requested and created media-track summaries without storing SDP or ICE candidate values.
- Added counters for WelcomeEye media TLVs 203, 98, 100 and 101.
- Intended to help diagnose WelcomeEye Connect V1 compatibility where output control works but live video fails.

## 0.3.0-beta.4 - 2026-09-11

Support diagnostics update.

- Expanded downloadable diagnostics with runtime media, worker/session, stream format, buffer and control state.
- Diagnostics explicitly omit private connection data and media payloads.

## 0.3.0-beta.3 - 2026-09-11

Branding update.

- Added Philips WelcomeEye app-style branding assets and README logo.

## 0.3.0-beta.2 - 2026-09-11

Second public beta with local output controls.

- Added **Ouvrir la gâche** (output 1) and **Ouvrir le portail** (output 2).
- Added temporary media-session warmup before output commands.
- Output commands are sent exactly once and never automatically retried.

## 0.2.0-beta.1 - 2026-09-10

First public beta.

- Direct local connection to Philips WelcomeEye Connect 2.
- On-demand H.264 video and G.711 A-law audio handling.
- Home Assistant camera streaming and native WebRTC viewing.
- Configuration and reauthentication through the Home Assistant UI.
