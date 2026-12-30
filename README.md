# SMART SCHOOL TEST

This is a separate TEST website, Supabase source tree, seed mechanism and ESP32 project. Public examples use fictional identities and slots. The real local mapping is kept in `config/fingerprint-mappings.json`, which is ignored by Git and must remain local.

The seed script is restricted to project ref `exqhvfcgdiboilmnptvc` and its exact HTTPS URL. Configure private credentials only in ignored local files. See `docs/CONFIGURATION_REQUIRED.md`. Nothing here should fall back to the production backend.

## Fingerprint attendance video demonstration

The persistent demonstration reuses the project's `attendance`, `lesson_occurrences`, `device_scan_events`, `entry_holds`, `entry_decisions`, and authorization records. A Director reset creates the previous session (Mohamed Amin present, Yasser absent) and current session (Mohamed Amin waiting, Yasser absent). Device scans are resolved by the TEST backend through its TEST device mappings. The three role dashboards read the stored records; Teacher and Direction are scoped to the one TEST class, while the Parent account is linked only to Yasser.

The TEST firmware is intended to recognize the existing AS608 templates through separate TEST backend mappings provisioned from the private local mapping manifest. It does not contain slot-to-student mappings and it does not write sensor templates. The private manifest remains local and ignored by Git. Keep enrollment disabled.

The source is prepared but the demo is not live until a separate TEST Supabase project is configured, its migrations and Edge Functions are applied, and the guarded seed is explicitly run. The seed accepts only project ref `exqhvfcgdiboilmnptvc` and URL `https://exqhvfcgdiboilmnptvc.supabase.co`. No tests, database operations, deployment, hardware checks, or upload are performed by this implementation/build task.
