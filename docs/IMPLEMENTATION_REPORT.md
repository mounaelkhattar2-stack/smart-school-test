# Implementation report

- The folder has a separate role-based website, Supabase migration/function tree, seed mechanism and ESP32 project.
- The real local identity-to-slot mapping file is preserved and ignored by Git. A fictional mapping example is provided for publication. Firmware source and documentation no longer encode the real student-to-slot associations.
- The seed script accepts only ref `exqhvfcgdiboilmnptvc` and its exact matching HTTPS URL, checked independently. It still requires test mode and explicit confirmation, refuses non-empty tables, and now attempts reverse-order compensating cleanup after partial failure. It was not executed.
- `.gitignore` excludes the private mapping, `firmware/BUILD.log`, generated firmware build outputs, website `dist/`, `.env` files, and secret headers while retaining examples.

No files were staged, committed or pushed. No seed, SQL, test, build, deploy, database or hardware action was performed for this publication-preparation task.
# Fingerprint attendance video demo implementation

## Prepared in source

- Added an isolated migration for the persistent video demo state, exact TEST attendance fixtures, scan-decision RPCs, Director authorization RPC, narrowly scoped RLS, and Realtime publication membership.
- Added a Director-only Edge Function for authorization and confirmed demo reset. It checks the exact TEST URL and project ref and validates the caller's active role using `profiles`.
- Updated the device attendance Edge Function to call the TEST demo attendance RPC and return the student's display name and durable denied receipt to the firmware.
- Added live persisted demo panels to the Direction, Teacher, and Parent dashboard pages. Parent reads only Yasser's linked records; the other roles show the two-student class. Dashboard updates subscribe to stored changes.
- Updated the TEST LCD idle prompt and timed feedback states for Mohamed, Yasser's denied scan, and Yasser's authorized second scan.
- Updated the seed mechanism and configuration notes to use the exact two students, one Parent linked only to Yasser, and the private local TEST fingerprint mappings.

## Not performed

No seed script, migration, SQL, test, simulation, live API call, database write, deployment, hardware check, firmware upload, commit, or push was run as part of this implementation. The physical AS608 templates were not accessed or changed. The public tree does not include the private mapping, local secrets, service-role key, or firmware secrets.

## Still required for a live demo

Create/configure the separate Supabase project with ref `exqhvfcgdiboilmnptvc`, apply its migrations, configure Edge Function secrets, set local website and firmware TEST configuration, then run the guarded seed only when separately authorized. A physical demonstration still requires later explicit hardware authorization. Source/build success alone does not verify those live services or hardware.
