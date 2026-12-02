# WelcomeEye 0.4.10-beta.1

## Install

In HACS, open **Philips WelcomeEye**, select **0.4.10-beta.1** and install it. Restart Home Assistant and reload the dashboard or Companion app frontend. Keep your existing integration entry and card. If you manage the card resource manually, use `/welcomeeye_local/welcomeeye-card.js?v=0.4.10-beta.1`.

## Live video

The WelcomeEye card sends its WebRTC offer while the browser is still gathering connection candidates. If a TURN relay becomes available after the offer, the card forwards it to the same viewer. To check startup on your installation, open the live card, close it and reopen it. If you use remote access, repeat on mobile data.

## Doorbell photos

Some Connect 2 R001 monitors report a local press on channel 0. With one entrance configured, the integration now uses that entrance for automatic ring photos. Existing automations still receive channel 0 immediately. Two-panel setups continue to use their configured ring mapping.

If automatic capture is enabled, press the bell and check that **Last doorbell image** and the photo library show the new photo. If capture is restricted to an existing live view, open that entrance first. If the selected media directory is missing, Home Assistant shows a warning in **Repairs**. Restore the directory or choose an available one under **Reconfigure → Photo management → Storage for new photos**.

If you use the optional Companion notification blueprint, re-import the beta blueprint under **Settings → Automations & scenes → Blueprints**. It checks that the saved attachment belongs to the selected intercom and entrance, including channel-specific photo folders. After a press, check that the phone receives the same photo you see in the library. [Beta notification blueprint](https://github.com/Mins95/WelcomeEye/blob/v0.4.10-beta.1/blueprints/automation/welcomeeye_local/ring_photo_notification.yaml)

## Validation

The Linux WebRTC checks use the TLS libraries shipped with the tested Home Assistant Core release. An isolated Python environment using cryptography 51.0.0 and pyOpenSSL 26.5.1 timed out during the WebRTC data-channel test on x86-64 and ARM64.

Automated checks use a simulated R001 press and verify the resulting JPEG on disk. The WebRTC runtime check sends synthetic video between two local peers with a delayed network candidate. A separate browser test simulates a late TURN relay. A physical R001 press, video over an external TURN relay and attachment delivery to a phone still need confirmation on this beta.

## Roll back

Select stable **0.4.9** in HACS, restart Home Assistant and reload the frontend. Restore `?v=0.4.9` if you manage the card resource manually. On 0.4.9, a single-entrance R001 that reports channel 0 will again emit the ring event without automatically saving a photo for that press.
