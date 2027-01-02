# Deployment

The dashboard is a single container without a database or volumes. It needs to reach the Voltius server over HTTP, and you need to reach the dashboard over a private network.

## Docker Compose

```bash
git clone https://github.com/VoltiusApp/admin-dashboard
cd admin-dashboard
cp .env.example .env    # fill in the values, see configuration.md
docker compose up -d
```

Compose downloads the image, for amd64 or arm64, and publishes the dashboard on port 3001. The variables are explained in [Configuration](configuration.md).

## Network access

Compose publishes port 3001 on every interface of the host. Docker adds its own firewall rules for published ports, so `ufw` rules may not block it. Test from outside your network that the port doesn't answer.

### Bind the port to localhost

The override file `docker-compose.loopback-only.yml` publishes the port on `127.0.0.1` only. You then reach the dashboard through an SSH tunnel or `tailscale serve`:

```bash
docker compose -f docker-compose.yml -f docker-compose.loopback-only.yml up -d
```

Pass both files every time you run `docker compose up`. Without the second one, the port is open on every interface again. The file uses `!override`, which needs Docker Compose 2.24.4 or newer.

To open a tunnel from your computer:

```bash
ssh -L 3001:127.0.0.1:3001 user@your-host
```

Then open `http://localhost:3001/admin/login`.

### HTTPS

If a reverse proxy or `tailscale serve` puts HTTPS in front of the dashboard, set `COOKIE_SECURE=true`. This doesn't make it safe to expose the dashboard to the internet.

## Updating

```bash
docker compose pull
docker compose up -d
```

If you use the localhost override, add both `-f` flags to both commands.

If you have your own changes, build the image from your checkout instead:

```bash
git pull
docker compose up -d --build
```

Update the server first. With an older server the dashboard still runs, but pages that need newer endpoints only show a note.

### Choosing a version

`DASHBOARD_TAG` in `.env` picks the image:

| Tag | Meaning |
|---|---|
| `latest` | The newest build of `main`. Moves on every change. The default. |
| `stable` | The newest release. |
| `<version>` | One release, such as `0.2.0`. Never changes. |
| `sha-<short>` | One exact build, named after the first seven characters of its commit, such as `sha-9154b04`. Never changes. |

`stable` exists from the first release on. If `docker compose pull` says that the tag wasn't found, check the spelling and don't run `up`, because that would build your checkout and give it that name.

The [releases](https://github.com/VoltiusApp/admin-dashboard/releases) list what changed. With `stable`, security fixes reach you with the next release.

Before you go from `latest` to `stable`, make sure the newest release isn't older than what you run. The dashboard stores nothing, so you can go back to an older version at any time.

## Voltius production

The hosted Voltius service runs the dashboard from a checkout of this repository in `/home/ubuntu/fourretout/voltius-admin-dashboard`. Its variables are in `.env.prod` in that folder, which is ignored by Git and has mode 600. The port is bound to `127.0.0.1`, so access goes through an SSH or Tailscale tunnel.

```bash
cd /home/ubuntu/fourretout/voltius-admin-dashboard
git pull
docker compose -p voltius-admin-dashboard --env-file .env.prod \
  -f docker-compose.yml -f docker-compose.loopback-only.yml up -d --build
```

This builds the image on the host. Every push to `main` also builds one for amd64 and arm64 and pushes it to `ghcr.io/voltiusapp/voltius-admin-dashboard` as `latest`.

## Troubleshooting

| What you see | Likely cause |
|---|---|
| "Login is not configured" | `ADMIN_SECRET` is empty in the dashboard's environment. |
| "Invalid email or password" with the right password | The address is missing from `ADMIN_EMAILS`, or `ADMIN_PASSWORD` is empty in the dashboard's environment. |
| The login page comes back without an error | `COOKIE_SECURE=true` while you use plain HTTP. |
| "API returned 401" | `ADMIN_SECRET` differs between dashboard and server. |
| "API returned 503" | The server has no `ADMIN_SECRET`. |
| "Network error: fetch failed" | The dashboard can't reach `ADMIN_API_URL`. |
| Revenue figures are missing on a server with billing | The server's `/v1/meta` didn't answer within three seconds, so the dashboard treats it as self-hosted. Reload the page. |

On Overview and Users, 401 and 503 appear below the title "Could not reach the Voltius server", even though the server did answer.

`docker compose logs admin-dashboard` shows the dashboard's own errors.
