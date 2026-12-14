# V1 cloud doorbell and ring photos

[Documentation](README.md) · [Installation](installation.md) · [Photo settings](settings.md#photo-management)

**Stable 0.4.6:** optional V1 / DES9900VDP cloud ring notifications and automatic HA photos have been physically validated. The cloud option is **OFF by default**. Video, sound, microphone and strike/gate controls continue to use local protocols.

## Enable the optional cloud route

Install **0.4.6** in HACS, restart HA and keep the existing entry. For an identified Connect V1 / DES9900VDP, open **Reconfigure** and enable **Enable V1 cloud doorbell notifications**. An upgrade with cloud OFF does not register a receiver.

HA creates its own installation and FCM receiver, then associates that receiver's token and the device UID through the manufacturer's LT push service. This requires Internet access to the manufacturer and Google/Firebase, with no incoming port. No Philips account/password or phone token is requested, and the local unlock code is not sent. No local V1 bell listener is enabled.

A valid recent notification for this device produces an immediate `welcomeeye_local.ring` event with `source: cloud` and a five-second ring-sensor pulse. Stale, unrelated, malformed and duplicate messages cannot trigger a ring or photo. The ring sensor is unavailable until the subscription and receiver are ready.

## Automatic photos and the ringing limitation

Enabling V1 cloud also exposes **Ring image capture / Capture sur sonnerie** and **Last ring**. Capture defaults **ON** unless a saved OFF preference exists. One fresh local snapshot starts after the configured delay, **4 seconds after HA accepts the ring by default**, using the shared media session. Change this from 0 to 120 seconds under **Reconfigure → Photo management**. It updates Last ring and attempts a save in **Media → WelcomeEye**. This is HA's own fresh image, not the monitor's stored/native photo. A longer delay does not guarantee uninterrupted ringing.

**Known limitation:** this acquisition can stop the native monitor call and outdoor-unit ringing around **five seconds after the press**. Smartphone notifications and ringing in the Philips app continue. Set **Capture sur sonnerie OFF** to avoid automatic photo acquisition while retaining cloud ring detection and events. The choice persists across reloads/restarts; live players and camera-thumbnail requests can still acquire media. See [capture behavior and storage](captures.md).

## Privacy and lifecycle

Cloud opt-in sends the device UID and the separate HA receiver identity/token to the push services. Receiver credentials stay in HA's private `.storage`, outside entity attributes, events, logs and diagnostics. This storage is not encrypted at rest; treat backups as sensitive. Deduplication retains bounded hashes rather than notification text. Media and physical output commands stay local.

## Registration recovery in 0.4.11-beta.1

Stable 0.4.10 stops after three connection attempts per load. In 0.4.11-beta.1, temporary Google enrollment failures can recover while HA keeps running. After `PHONE_REGISTRATION_ERROR` on a new installation, the next attempts wait 1 minute, 5 minutes, then 15 minutes each. Other temporary registration failures use increasing delays from 5 seconds to 15 minutes. A longer server retry interval takes precedence. If the server asks for more than 24 hours, automatic retries stop.

In the downloaded integration diagnostics, look under `v1_cloud_doorbell`. During `retry_wait`, `retry_reason` and `next_retry_delay` show the reason and scheduled delay in seconds. `last_gcm_error` keeps the last recognized refusal even after recovery. An unrecognized error is recorded as `unknown`. For `failed_reload_required`, check the reported cause before reloading. Once **Cloud connection** is connected and **Doorbell subscription** is confirmed, press the bell once and check `rings_received`.

Disable/unload stops callbacks and attempts to disable only the HA subscription. Failed cleanup is retained for a later reload, without creating a new receiver while disabled. Remote data deletion and every provider multi-client behavior are not guaranteed.

Diagnostics report readiness, accepted delivery and fixed rejection reasons without exposing UIDs, tokens, raw timestamps or payloads. `delivery_observed` means an accepted ring was received. Automatic capture diagnostics distinguish media acquisition from Media-save failures.

## Historical development evidence

The [earlier timestamp-correction report](release-043-beta13.md) records the implementation and offline checks before subsequent physical confirmation. It is historical evidence; the current support status is described above.
