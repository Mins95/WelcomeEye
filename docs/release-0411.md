# WelcomeEye 0.4.11

Install **0.4.11** in HACS, restart Home Assistant and refresh the dashboard. Keep your existing integration entries and cards. If you manage the card resource manually, use `/welcomeeye_local/welcomeeye-card.js?v=0.4.11`.

## What to check

- Open [live video](card.md#live-viewing-on-phones-and-desktops). Pinch or use **+** and **−** to zoom. Drag to pan and tap the percentage to reset. Double-tap the picture for fullscreen. Enable **Button haptic feedback** in the card editor if you want vibration on supported devices.
- Switch entrances if you have two. The new view starts at normal size with sound and microphone off. Listening does not enable the microphone.
- Select **Resume playback** if your browser pauses the picture. The card reuses the current connection. If no picture arrives after connection, close the viewer and try again.
- For Connect V1, check **Cloud connection** and **Doorbell subscription**. [Registration diagnostics](v1-cloud-doorbell.md#registration-recovery-in-0411) show the last recognized refusal and retry delay.

This release retains the playback and notification code from 0.4.11-beta.2. Tests used simulated devices. AAC-LC recovery with missing channel counts still needs confirmation on hardware. Automatic ring photos can interrupt the indoor monitor when a new live stream is needed. See [photo settings](captures.md).

## Roll back

Select **0.4.10** in HACS, restart Home Assistant and refresh the dashboard. For a manually registered card, restore `?v=0.4.10`. The previous version has no live zoom and limits Connect V1 cloud registration attempts per load.
