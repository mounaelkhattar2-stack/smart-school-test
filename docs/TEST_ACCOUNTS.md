# TEST accounts

The guarded seed script is prepared with these public demo credentials for the isolated TEST project:

| Role | Login ID | Password |
| --- | --- | --- |
| Director | `directeur` | `12345678` |
| Teacher | `maitre` | `12345678` |
| Parent | `parent` | `12345678` |

These are deliberately shared, public demo credentials. Use them only in a disposable, isolated TEST project; never reuse them for a personal account. The guarded seed script reads the same value from ignored local `config/.env` and assigns it to all three accounts. No Auth accounts have been created; the seed script was not run. A separate machine-only device identity has its own private password setting and is not a dashboard user.
