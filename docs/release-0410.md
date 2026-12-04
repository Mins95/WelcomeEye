# WelcomeEye 0.4.10

Install **0.4.10** from HACS, restart Home Assistant and reload the dashboard. Keep your existing entry and cameras. If you manage the card resource manually, use `/welcomeeye_local/welcomeeye-card.js?v=0.4.10`.

## What to check

- On Home Assistant 2026.12, check the log after restarting. The camera platform now uses Home Assistant's built-in naming rules. The primary camera keeps the device name and the second camera uses its translated name or your registry customization.
- Open live video from the card. The card sends its offer earlier and forwards relay candidates received later. Startup time depends on the network.
- On a Connect 2 R001 with a single entrance, automatic ring photos now recognize local channel 0. A missing photo storage directory appears under **Repairs**. The optional [Companion notification blueprint](https://github.com/Mins95/WelcomeEye/blob/v0.4.10/blueprints/automation/welcomeeye_local/ring_photo_notification.yaml) checks the source of the JPEG. Re-import it if you use it.

## Roll back

Select **0.4.9** in HACS, restart Home Assistant and reload the dashboard. If you registered the card manually, restore `?v=0.4.9`. Rolling back removes the single-entrance channel 0 photo fix.
