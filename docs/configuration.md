# Configuration

The dashboard reads environment variables only. Docker Compose takes them from `.env`, `pnpm dev` from `.env.local`. Copy `.env.example` as a starting point.

| Variable | Required | Description |
|---|---|---|
| `ADMIN_API_URL` | yes | URL of the Voltius server as the dashboard reaches it, without a trailing slash. In Docker, `localhost` is the dashboard's own container, so use the host's address, for example `http://192.0.2.10:14372`. If the dashboard has joined the server's Docker network, `http://voltius-server:8080` works too. |
| `ADMIN_SECRET` | yes | Shared secret for the server's admin API. It has to match `ADMIN_SECRET` on the server. Generate one with `openssl rand -hex 32`. |
| `ADMIN_EMAILS` | yes | Comma-separated list of the email addresses that may sign in. |
| `ADMIN_PASSWORD` | yes | One password shared by all of these addresses. |
| `COOKIE_SECURE` | no | Set it to `true` if you open the dashboard over HTTPS. The default is `false`. With `true` over plain HTTP, the browser drops the cookie and you can't sign in. |
| `DASHBOARD_TAG` | no | Tag of the image Compose runs. The default is `latest`, `stable` is the newest release. See [Choosing a version](deployment.md#choosing-a-version). |

Restart the dashboard after changing a value. With Compose, run the same `docker compose … up -d` command you started it with, including any `-f` flags. Leaving out the [localhost override](deployment.md#bind-the-port-to-localhost) opens the port on every interface.

Server options such as registration, email delivery and rate limits are not set here. They live on the [Settings page](pages.md#settings) or in the server's own environment.

## Sign-in and sessions

The addresses in `ADMIN_EMAILS` don't need a Voltius account. The server's audit log records the address you signed in with, so give each admin their own.

A session lasts eight hours. It is a signed cookie that scripts in the browser can't read, and the dashboard stores nothing about it. To end sessions early:

- Remove an address from `ADMIN_EMAILS` to sign that person out.
- Change `ADMIN_PASSWORD` or `ADMIN_SECRET` to sign everyone out.

Both take effect once the dashboard restarts.

Because all admins share the password, change it whenever someone leaves the team. The dashboard doesn't limit failed sign-in attempts either, which is one more reason to keep it off the internet.
