# Elite Center backend

This repository contains the Node.js API, its persistent-data directory, and the admin panel source. It is separate from the Flutter app repository.

## Deploy with Render

1. Push this directory as the root of a separate GitHub repository. Do not include `.env`, `data/`, SQLite files, or student data.
2. In Render, create a Blueprint from that repository and apply `render.yaml`. It creates the API and admin static site.
3. Set the API service secrets in Render:
   - `ADMIN_ACCESS_CODE`: a new, strong admin login code.
   - `FIREBASE_PROJECT_ID`: the Firebase project ID.
   - `FIREBASE_SERVICE_ACCOUNT_JSON`: the complete service-account JSON.
4. Keep the persistent disk mounted at `/var/data`. The deployment config sets `ELITE_DATA_DIR` there.
5. Before relying on the Flutter app, fill the public Firebase fields in `remote-config/config.json` (`projectId`, `apiKey`, `appId`, `messagingSenderId`, and Google `serverClientId`). Do not put service-account credentials in that file.
6. Confirm `https://elite-center-server.onrender.com/api/health` returns `{"ok":true}`, `/config.json` returns the app config, and the admin site can sign in.

The admin site is served separately at `https://elite-center-admin.onrender.com`. The API's CORS allowlist is configured for that origin.

## Local run

```sh
npm ci
cp .env.example .env
# Fill the Firebase server settings and choose a new local admin code in .env.
npm start
```

The API uses `./data` locally. Build the admin panel for a production API URL with:

```sh
API_BASE_URL=https://elite-center-server.onrender.com npm run admin:build
```
