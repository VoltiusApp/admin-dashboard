# Contributing to the Voltius admin dashboard

Bug fixes and improvements are welcome. Everyone taking part in this project is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Reporting issues

- Search existing issues before opening a new one.
- Say which page is affected, which commit you run and how to reproduce the problem.
- For security vulnerabilities, **do not open a public issue**. See [SECURITY.md](SECURITY.md) for how to report them.

## Development setup

Copy `.env.example` to `.env.local`, fill in the values from the [README](README.md), then run `pnpm install` and `pnpm dev`. The dashboard needs a running [Voltius server](https://github.com/VoltiusApp/server) with the same `ADMIN_SECRET`.

## Before you open a pull request

- `pnpm build` passes.
- New environment variables are documented in `.env.example` and in the README.
- New pages live under `/admin` and new API routes under `/api/admin`, so the login check in `middleware.ts` covers them.

## Commit messages

Use the format `type(scope): short description`, for example `feat(users): show signed-in devices`. Common types are `feat`, `fix`, `refactor`, `chore`, `docs` and `perf`. Keep the subject line under 72 characters.

## Pull requests

Open the pull request against `main` and keep it to one logical change. If it needs a new admin endpoint on the server, link the server pull request.
