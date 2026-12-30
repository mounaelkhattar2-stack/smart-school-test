# Configuration required

## Public examples and private local values

`config/.env.example`, `website/.env.example`, `firmware/.../secrets.example.h`, and `config/fingerprint-mappings.example.json` are placeholder/example files intended for source control. They contain no live project keys or real identity-to-slot assignments.

Keep the real local mapping in `config/fingerprint-mappings.json`; it is ignored by Git and was preserved. The seed script reads that file, not the fictional example. Keep private Supabase service credentials, device password and browser build configuration in ignored local `.env` files or the existing local `secrets.h`. The demo dashboard password is intentionally public and shared by the three TEST accounts; never reuse it for personal accounts. Never put a service-role key into the website config or firmware source.

## Exact seed project restriction

The seed script accepts only project ref `exqhvfcgdiboilmnptvc` and URL `https://exqhvfcgdiboilmnptvc.supabase.co`. It validates the ref and URL independently, checks HTTPS and rejects URL credentials, ports, paths, query strings and fragments. Production and every other project are rejected. `SMART_SCHOOL_TEST_MODE=true` and `SMART_SCHOOL_TEST_SEED_CONFIRM=I_UNDERSTAND_TEST_ONLY` remain required.

Create the separate Supabase project, apply the isolated migration chain through an authorized process, and configure only its own Edge Function secrets. The seed script is not run as part of this work. It refuses a non-empty target and attempts compensating cleanup if an insert fails; because Auth and REST writes cannot share one transaction, inspect the TEST project if it reports incomplete rollback.

The public mapping example is fictional. For local TEST operation, the seed reads the existing private mapping manifest and validates two TEST students with five unique, valid sensor slots each. It does not copy slot assignments into tracked source. The seed prepares two students, one class, three human profiles, one machine-only device identity, the TEST device registration, pilot rows and mappings. The Parent attaches only to Yasser; RLS keeps Mohamed Amin out of the Parent account. Teacher and Director can access both students through their existing roles.

For the three human accounts, the seed script reads `SMART_SCHOOL_TEST_SHARED_PASSWORD` from ignored local `config/.env` and assigns it to `directeur`, `maitre`, and `parent`. The isolated TEST script accepts a minimum of eight characters. No accounts were created and the seed remains unexecuted; each person who uses the seed must configure the separate TEST project and its private service credentials first.

## Persistent video demonstration

The additive migration `20261230203738_attendance_video_demo.sql` adds a single RLS-protected demo-state row and service-only functions. It reuses existing attendance, scan, hold, decision, authorization and audit tables. The `video-demo-management` Edge Function authenticates the caller and checks the active `DIRECTION` role from `profiles`; it exposes only the Yasser authorization action and a confirmed demo reset. The device attendance Edge Function calls the demo RPC, which resolves the recognized sensor slot against the TEST device mapping on the server.

At reset, the previous session is Mohamed Amin `PRESENT` and Yasser `ABSENT`; the current session starts Mohamed Amin `NOT_RECORDED` and Yasser `ABSENT`. A denied Yasser scan is stored and does not change attendance. Direction authorization is recorded separately and leaves him waiting for a new fingerprint scan. Only the subsequent server-confirmed scan changes the current record to `PRESENT`. The Parent dashboard reads only the linked Yasser rows and retains the previous absence.

Teacher, Direction and Parent dashboards read persisted attendance and subscribe to Supabase Realtime. The UI does not manufacture attendance status. The private local mapping file supplies the existing AS608 template assignments to the TEST seed mechanism; the firmware sends a recognized slot ID and never embeds student IDs, slot mappings, template bytes, or service credentials. The TEST firmware displays `POSEZ VOTRE / DOIGT` at idle and displays success only after a server-confirmed receipt.

Before the demo can run, create and configure the separate project at the exact ref and URL above, apply the TEST migrations, configure its Edge Function secrets, build with local TEST-only firmware/browser settings, and explicitly run the guarded seed. This task has not run the seed, applied migrations, contacted Supabase, checked the device, or uploaded firmware. Without those steps the dashboards and terminal cannot show live records.
