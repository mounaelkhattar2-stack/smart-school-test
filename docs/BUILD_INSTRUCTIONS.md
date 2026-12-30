# Build and setup instructions

## Website

The TEST website builds from `website/`:

```powershell
cd website
npm run build
```

Output is written to `website/dist` (ignored by Git). The build validates the exact TEST project ref and URL. When no local `.env` exists, it preserves the public TEST URL and publishable key from `public/supabase-config.js`; invalid overrides fail closed.

The separate TEST GitHub Actions workflow builds `website/dist` and deploys it to GitHub Pages. Configure **Settings → Pages → Build and deployment → Source: GitHub Actions** before running it.

## Seed dependencies and account creation

From the repository root, create the private configuration and run the seed:

```powershell
Copy-Item .\config\.env.example .\config\.env
notepad .\config\.env
npm install --prefix scripts
npm --prefix scripts run seed
```

In `config/.env`, supply the TEST project's service-role key, keep the shared demo password as `12345678`, and set a separate device password with at least 24 characters. Ensure the private `config/fingerprint-mappings.json` exists. Never commit `config/.env`.

The seed is restricted to the exact TEST project and refuses non-empty protected tables. It provisions the fictional accounts, two students, device identity, mappings and attendance fixtures. It does not access the physical fingerprint sensor.

## Firmware source (physical phase later)

The separate sketch is under `firmware/SMART_SCHOOL_TEST_ESP32`. Its compile instructions are in that folder's README. Keep TEST Wi-Fi/device secrets local. Do not upload or operate hardware during the software setup.
