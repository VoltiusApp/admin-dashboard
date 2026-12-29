<p align="center">
  <img src="public/logo.png" alt="Voltius logo" width="96" height="96">
</p>

<h1 align="center">Voltius Admin Dashboard</h1>

<p align="center">
  <a href="https://github.com/VoltiusApp/admin-dashboard/actions/workflows/check.yml"><img src="https://github.com/VoltiusApp/admin-dashboard/actions/workflows/check.yml/badge.svg?branch=main" alt="Check status"></a>
  <a href="https://github.com/VoltiusApp/admin-dashboard/actions/workflows/docker.yml"><img src="https://github.com/VoltiusApp/admin-dashboard/actions/workflows/docker.yml/badge.svg?branch=main" alt="Docker build status"></a>
  <a href="https://docs.voltius.app/self-hosting/admin-dashboard/"><img src="https://img.shields.io/badge/docs-docs.voltius.app-06b6d4" alt="Documentation"></a>
</p>

A web console for running a [Voltius server](https://github.com/VoltiusApp/server).

Look up accounts and teams, ban or delete users, extend trials, end shared terminal sessions, change server settings and read the audit log. The dashboard is optional, and the server runs fine without it. It keeps no data of its own and does everything through the server's admin API.

> [!WARNING]
> Everyone who can sign in here controls every account on your server. Keep the dashboard on a private network such as Tailscale, a VPN or your LAN, and never publish it on the internet.

## Quick start

You need Docker and a Voltius server that has `ADMIN_SECRET` set.

```bash
git clone https://github.com/VoltiusApp/admin-dashboard
cd admin-dashboard
cp .env.example .env    # fill in the values
docker compose up -d
```

Open `http://<private-ip>:3001/admin/login` and sign in with an address from `ADMIN_EMAILS` and the `ADMIN_PASSWORD`. Compose publishes port 3001 on every network interface. [Bind it to localhost](docs/deployment.md#bind-the-port-to-localhost) if the host can be reached from the internet.

## Documentation

| Page | What it covers |
|---|---|
| [Pages and actions](docs/pages.md) | What you can see and do on each page |
| [Configuration](docs/configuration.md) | Environment variables, sign-in and sessions |
| [Deployment](docs/deployment.md) | Docker, network access, updates, production and troubleshooting |
| [Development](docs/development.md) | Local setup, how the code is organised, how to add a page |
| [Self-hosting guide](https://docs.voltius.app/self-hosting/) | Setting up the server itself |

## Help and contributing

Report bugs in the [issue tracker](https://github.com/VoltiusApp/admin-dashboard/issues). Security problems go to the address in [SECURITY.md](SECURITY.md), not into an issue. If you want to change something, start with [CONTRIBUTING.md](CONTRIBUTING.md).
