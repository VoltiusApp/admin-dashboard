# Contributing to the Voltius admin dashboard

Bug fixes and improvements are welcome. Everyone taking part in this project is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Reporting issues

- Search existing issues before opening a new one.
- Say which page is affected, which commit or image tag you run and how to reproduce the problem.
- For security vulnerabilities, **do not open a public issue**. See [SECURITY.md](SECURITY.md) for how to report them.

## Development setup

[docs/development.md](docs/development.md) explains how to run the dashboard locally, where things are in the code and how to add a page.

## Before you open a pull request

- Type check, lint and build pass. The commands are in [docs/development.md](docs/development.md#checks).
- New environment variables are documented in `.env.example` and in [docs/configuration.md](docs/configuration.md).
- New or changed pages are described in [docs/pages.md](docs/pages.md).
- New pages live under `/admin` and new API routes under `/api/admin`, so the login check in `middleware.ts` covers them.

## Commit messages

Use the format `type(scope): short description`, for example `feat(users): show signed-in devices`. Common types are `feat`, `fix`, `refactor`, `chore`, `docs` and `perf`. Keep the subject line under 72 characters.

## Pull requests

Open the pull request against `main` and keep it to one logical change. If it needs a new admin endpoint on the server, link the server pull request.
