# Pages and actions

What you see depends on the server. Revenue, subscriptions and the promo funnel only appear when the server has billing set up, so they are hidden on self-hosted servers.

Press <kbd>Ctrl</kbd>+<kbd>K</kbd> (<kbd>⌘</kbd>+<kbd>K</kbd> on a Mac) on any page to search for a user, jump to a page or export the user list as CSV.

| Page | Path | What it shows |
|---|---|---|
| [Overview](#overview) | `/admin` | Sign-ups, churn, tiers and storage at a glance |
| [Users](#users) | `/admin/users` | All accounts, with search, filters and actions |
| [Teams](#teams) | `/admin/teams` | Teams with their members and invitations |
| [Terminals](#terminals) | `/admin/terminals` | Shared terminal sessions that haven't ended |
| [Churn](#churn) | `/admin/churn` | Downgrades over time |
| [Audit log](#audit-log) | `/admin/audit` | What admins and the server's clean-up jobs changed |
| [Email](#email) | `/admin/email` | Addresses whose verification mail bounced |
| [System](#system) | `/admin/system` | Health of the server and its instances |
| [Settings](#settings) | `/admin/settings` | Server settings you can change without a restart |
| [Handles](#handles) | `/admin/handles` | Accounts whose handle doesn't match their email |

## Overview

Sign-ups against churn for the last 90 days, how accounts are spread over the tiers, storage, active users and trials, and the most recent sign-ups and downgrades. With billing, it also shows recurring revenue, failed payments, refunds, recent orders and the promo funnel.

## Users

Search by email or handle and filter by tier, banned accounts or accounts waiting for deletion. Selecting a user opens a panel with the most common actions. The full page adds the rest.

Select several users to set a tier, extend trials, ban or unban them together. The dashboard skips users an action doesn't apply to and tells you how many. Accounts marked as staff can't be banned this way.

On a user you can:

- change the tier, seats, discount and trial
- set the admin override, which stops billing webhooks from changing the tier
- mark the account as staff, which leaves it out of the promo funnel and gives it no extra rights
- write internal notes
- set a new handle; the old one is retired for good
- ban or unban the account
- see signed-in devices and sign them out
- clear two-factor authentication
- resend the verification email, or mark the address as verified or unverified
- delete or restore the account

**Clearing two-factor** removes the authenticator app, all passkeys and the recovery codes, and ends the user's sessions. Their master password alone signs them in afterwards, so make sure you know who is asking.

**Deleting** locks the account at once. You can restore it until the server purges it, which happens after `USER_PURGE_GRACE_DAYS` (30 days unless the server sets something else). The dashboard always shows the default. "Purge immediately" on the full page removes the account and its sync data for good.

Someone who still owns a team can't be purged. An immediate purge fails with an error. The scheduled one keeps the account locked and frees its email address, and after that it can't be restored.

**Feature flags** are stored by the server, but nothing reads them yet. Switching one has no effect.

## Teams

All teams, newest first, with a search. A team's page lists its members and their roles, invitations that weren't accepted, and join requests. It is read-only.

## Terminals

Shared terminal sessions that haven't ended, with their host and teams. You can end a session here. Its content is end-to-end encrypted and never reaches the dashboard.

## Churn

Downgrades in a date range of up to 366 days, as a chart, a summary and a list. Upgrades and trials that ran out are not included. You can export the range as CSV. All dates are UTC.

## Audit log

Every action the server recorded for an admin, newest first. Filter it by action, admin and date.

## Email

Unverified accounts whose verification mail bounced. Until the address works, these people can't verify it, start a trial or pick their own handle. You can resend the mail from here.

The server only learns about bounces from Resend, through a webhook that needs `RESEND_WEBHOOK_SECRET`. With SMTP or without the webhook, this page stays empty even if mails bounce.

## System

Version, database, sync storage and server errors, the busiest routes with their errors and response times, plus one row for each server instance. Request counts start at zero whenever an instance restarts. The page also lists the server's settings, such as registration and email delivery.

## Settings

Registration, team invites, handles from email, email delivery and rate limits. Changes apply without a restart.

- A value set in the server's environment always wins and is read-only here.
- New email settings are only saved once a test email to your sign-in address went out. Turning email off needs no test.
- Passwords and API keys can only be saved if the server has `TOTP_ENC_KEY`, which it uses to encrypt them.

The [public docs](https://docs.voltius.app/self-hosting/admin-dashboard/#settings) go into more detail.

## Handles

Only visible while "Handles from email" is on. Lists the accounts whose handle differs from the one their email would give them. "Apply" renames those it can, and the old handles are retired for good. Rows marked "set by hand" have to be fixed on the user's page.
