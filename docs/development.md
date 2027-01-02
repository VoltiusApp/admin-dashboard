# Development

The dashboard is a [Next.js](https://nextjs.org) app (App Router, TypeScript, Tailwind CSS). You need Node 24 and pnpm. With `corepack enable`, you get the pnpm version from `package.json`.

## Run it locally

Start a [Voltius server](https://github.com/VoltiusApp/server) with `ADMIN_SECRET` set, then:

```bash
cp .env.example .env.local    # fill in the values, see configuration.md
pnpm install
pnpm dev
```

Open `http://localhost:3000/admin/login`. The dashboard has no demo data, so sign up a few accounts on your local server first.

## Checks

```bash
pnpm exec next typegen && pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

Pull requests run checks on GitHub as well. The workflows are in `.github/workflows`. How a version is published is described in [Releasing a version](releasing.md).

## Where things are

| Path | Contents |
|---|---|
| `middleware.ts` | Requires a session for everything under `/admin` and `/api/admin` except the login page |
| `app/(admin)/admin/` | One folder per page |
| `app/(admin)/nav.ts` | The entries in the sidebar and the command palette |
| `app/(admin-public)/admin/login/` | The login page |
| `app/api/admin/[...path]/` | Passes browser requests on to the server's admin API |
| `app/components/ui.tsx` | Shared components such as `Page`, `Section`, `StatCard` and `Badge` |
| `app/lib/` | Session, API access and formatting |

## How requests reach the server

The browser never talks to the Voltius server directly and never sees `ADMIN_SECRET`.

- Server components and server actions call `adminFetch`, `adminGet` or `adminMutate` from `app/lib/admin-api.ts`.
- Client components use `adminApi` from `app/lib/admin-client.ts`. It calls `/api/admin/…`, which forwards to `/v1/admin/…` on the server.

Both check the session and then add two headers: `X-Admin-Key` with the shared secret and `X-Admin-Email` with the signed-in address. The server trusts that address and writes it to the audit log.

## Adding a page

1. Create `app/(admin)/admin/<name>/page.tsx`. Keep it under `/admin`, or the login check won't cover it.
2. Add it to `navItems` in `app/(admin)/nav.ts`.
3. Load data with `adminGet`. It returns `missing` when the server is too old to know the endpoint, so show a short note in that case.
4. Use the components from `app/components/ui.tsx`, and `app/lib/format.ts` for dates, sizes and money.
5. Describe the page in [pages.md](pages.md).

If the page needs a new endpoint, open the pull request for the [server](https://github.com/VoltiusApp/server) first and link it.
