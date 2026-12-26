# Planar

A personal activity tracker. Log time, quantities, yes/no answers and ratings, then see how often you return to them.

## Local development

Use Bun 1.3.12, Node.js 24 and Docker Compose. From the repository root, run the following for a fresh checkout.

```sh
bun install --frozen-lockfile
cp apps/server/.env.example apps/server/.env
docker compose up -d --wait postgres
```

Set `BETTER_AUTH_SECRET` in the server environment to a random secret of at least 32 characters. Generate one with `openssl rand -hex 32`. Fresh installations use the PostgreSQL database `trace_tracker`. For an existing volume, changing `POSTGRES_USER`, `POSTGRES_PASSWORD` or `POSTGRES_DB` does not rename its role or database. Keep the existing credentials and database name in a Compose override and `DATABASE_URL` until you migrate them; preserve the volume to keep your data.

```sh
bun run db:migrate
bun run dev
```

Open [Planar](http://localhost:3001) and sign in as `dev@mail.com` with password `12345678`, or create an account, which starts empty. Vite proxies authentication and RPC requests to port 3000.

Run `bun run validate` for formatting, lint, type checks and production builds. After schema changes run `bun run db:generate` and review the generated migration before applying it.

See [product behavior](product.md) and [architecture](architecture.md).

## Phone app

Runs on an Android phone connected by USB, in [Expo Go](https://expo.dev/go) and without an emulator. Turn on USB debugging on the phone, install the Android platform tools, and with `bun run dev` running start:

```sh
bun run dev:mobile
```

It opens the app on the phone and passes ports 3000 and 8081 through the cable, so the server stays on `localhost`. Changes show as you save them.

Without a cable, from any network, install [cloudflared](https://developers.cloudflare.com/tunnel/downloads/) on the computer and scan the code this shows with Expo Go:

```sh
bun run dev:mobile --internet
```

Temporary Cloudflare tunnels carry both ports, with new addresses each time and no account. While it runs, anyone with an address can reach the development server, including the sample account with its known password. Connecting Google Health works only over the cable.

## Google Health

Optional. In a Google Cloud project, enable the Google Health API and create a web OAuth client with the redirect URI `http://localhost:3000/api/auth/callback/google`. Add the read-only activity, health metrics and sleep scopes to its consent screen. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the server environment, then connect under Connections.

Open the app on `localhost`, matching `BETTER_AUTH_URL`. The sign-in cookie does not carry over from `127.0.0.1`. While the Google app is in testing, only its test users can connect, and access ends after 7 days.

## Food data

The generic foods ship in `apps/server/data/foods.json.gz`. To rebuild them, download the SR Legacy and FNDDS JSON files from [FoodData Central](https://fdc.nal.usda.gov/download-datasets), unpack them and run `bun scripts/build-foods.ts <SR Legacy> <FNDDS>` in `apps/server`. Packaged products come from [Open Food Facts](https://world.openfoodfacts.org) under the Open Database License and need no key.

## Sample data

`bun run db:seed` creates the development account and fills every screen with sample data dated around today. It runs after `db:migrate` and `db:push` and before `dev`. Running it again resets the items it created and keeps the rest. It skips production and any database that isn't local. The data is in `apps/server/scripts/dev-data.ts`.
