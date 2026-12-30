# TEST ESP32 firmware configuration

The separate sketch uses a TEST-only device ID and server-authoritative fingerprint mappings. The real local identity-to-slot association is read by the guarded seed process from the private, Git-ignored mapping manifest. It is not copied into firmware source. The public firmware mock path uses fictional sample student identities and example slots only.

The device identity is machine-only and has no school profile. Keep its email/password, Wi-Fi credentials, Supabase URL/key and TLS material in a local ignored `secrets.h` created from `secrets.example.h`. The build remains fail-closed without those settings. Firmware enrollment is disabled by default; do not enable it for the existing templates.

The firmware is intended to recognize the existing AS608 templates through separate TEST backend mappings provisioned from the retained, private local mapping file. It sends the sensor's recognized slot identifier; the TEST backend resolves that identifier to a TEST student. The local manifest stores identity-to-slot metadata only, not fingerprint bytes, and remains ignored by Git. The tracked firmware does not publish student-to-slot associations or contain those mappings. No physical sensor inspection, template change, enrollment or upload was done.

For the video flow the TEST LCD idles on `POSEZ VOTRE / DOIGT`. A scan produces attendance feedback only after the TEST Edge Function returns a durable response. Mohamed's confirmed scan displays present; Yasser's first confirmed denial displays the Direction instruction and preserves his absent status; after a Director authorization, a new scan is required before the LCD and dashboards show present. The existing sensor templates must remain untouched.
