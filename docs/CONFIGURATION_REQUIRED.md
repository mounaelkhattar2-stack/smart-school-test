# Configuration required

## Current TEST software status

- Supabase project: `SMART SCHOOL TEST` (`exqhvfcgdiboilmnptvc`).
- All 22 published migrations, including `20261230203738_attendance_video_demo`, have been applied successfully.
- These Edge Functions are deployed and ACTIVE with JWT verification: `device-attendance`, `direction-account-management`, and `video-demo-management`.
- The website source contains the TEST project URL and its publishable key. The build script preserves this known TEST config when no local website `.env` is present.
- The GitHub Actions Pages workflow is present. GitHub Pages must be configured to use **GitHub Actions** as its source before the site can deploy.
- Demo accounts and student/session seed data have **not** been created yet. No physical ESP32 operation has occurred.

## Public examples and private local values

The published `config/.env.example` contains the TEST URL, publishable key, TEST ref, the deliberately public shared demo password, and placeholders for private service/device credentials. Copy it to `config/.env` locally and fill in the TEST-only service-role key and a unique device password. Never commit `config/.env`, `website/.env`, real `secrets.h`, or the private fingerprint mapping file.

Keep the local mapping in `config/fingerprint-mappings.json`; it is ignored by Git and intentionally remains on your computer. The seed script reads this exact file, not the fictional public example. It validates two students, five unique valid template slots per student, and the TEST device ID. No fingerprint template bytes are uploaded.

The dashboard password is intentionally public and shared by the three fictional TEST accounts:
- Direction: `directeur`
- Teacher: `maitre`
- Parent: `parent`
- Password for all three: `12345678`

Never reuse this password for personal accounts. The device account has a separate long password and is not a dashboard login.

## Exact seed project restriction

The seed script accepts only project ref `exqhvfcgdiboilmnptvc` and URL `https://exqhvfcgdiboilmnptvc.supabase.co`. It validates both independently and refuses every other project. It also requires:
- `SMART_SCHOOL_TEST_MODE=true`
- `SMART_SCHOOL_TEST_SEED_CONFIRM=I_UNDERSTAND_TEST_ONLY`
- A private TEST service-role key
- `SMART_SCHOOL_TEST_SHARED_PASSWORD=12345678`
- A separate device password of at least 24 characters
- The ignored local fingerprint mapping file

The seed refuses a non-empty target across its protected TEST tables. It creates three human Auth accounts, one machine-only Auth identity, exactly two TEST students, the TEST class and teacher, device registration, the private slot mappings, Parent-to-Yasser link, and the previous/current demonstration attendance records. It then initializes the video-demo state using the Director account. A failed seed attempts reverse-order cleanup and reports if rollback is incomplete.

## Run the software seed (no hardware)

From the repository root in PowerShell:

```powershell
Copy-Item .\config\.env.example .\config\.env
notepad .\config\.env
npm install --prefix scripts
npm --prefix scripts run seed
```

Before running, replace `PASTE_TEST_ONLY_SERVICE_ROLE_KEY_HERE` with the service-role/secret key from the **SMART SCHOOL TEST** project dashboard only. Generate a separate random device password (at least 24 characters) and put it in `SMART_SCHOOL_TEST_DEVICE_PASSWORD`. Keep both values inside ignored `config/.env`. Confirm that `config/fingerprint-mappings.json` exists locally. The script never prints the private mapping values or service key.

The script uses the pinned dependency in `scripts/package.json` and loads `config/.env` through Node's `--env-file` option. It does not enroll, erase, overwrite, read, or otherwise contact the physical AS608 sensor.

## Edge Function environment

The deployed functions require the custom Edge Function secret `SMART_SCHOOL_TEST_MODE=true`. Set it in the **SMART SCHOOL TEST** Supabase Dashboard under Edge Functions secrets (or via the Supabase CLI while linked to this exact TEST project). Supabase's built-in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are consumed by the deployed functions; never put the service-role key in the website or firmware.

For local website testing, `website/.env.example` contains only the URL, publishable key and TEST ref. The publishable key is meant for browser use; RLS remains the data access boundary.

## Persistent video workflow

After the seed is complete:

- Previous session: Mohamed Amin `PRESENT`; Yasser `ABSENT`.
- Current session starts: Mohamed Amin `NOT_RECORDED`; Yasser `ABSENT`.
- Yasser's first valid scan is saved as denied and leaves him absent.
- Direction authorizes the pending entry; this records authorization but does not mark him present.
- Yasser's next valid scan changes the current session to `PRESENT`.
- Teacher and Direction read the same records; Parent reads only Yasser's linked history, preserving the previous absence.

The dashboards subscribe to Supabase Realtime. The firmware source idles at `POSEZ VOTRE / DOIGT` and displays success only after a server-confirmed receipt.

## GitHub Pages

The TEST repository has `.github/workflows/deploy-test-pages.yml`. In GitHub, open **Settings → Pages → Build and deployment** and choose **GitHub Actions** as the source. Then run the workflow from **Actions → Deploy SMART SCHOOL TEST website → Run workflow**, or push a change under `website/`. This deployment is only for the separate TEST repository.

No firmware upload or physical hardware verification is part of the software setup.
