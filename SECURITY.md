# Security policy

## Supported versions

Fixes land on `main` and in the `latest` Docker image built from it. The `stable` image gets them with the next release. The dashboard is meant to run privately, behind Tailscale or an SSH tunnel, so please check that you run the newest version before you report something.

## Reporting a vulnerability

Please don't open a public issue, pull request or discussion for a security problem. Email [contact@voltius.app](mailto:contact@voltius.app) instead.

A useful report includes:

- the page or action that is affected and the commit or image tag you run
- whether the problem needs access to the private network or works from outside
- steps to reproduce it, or a proof of concept
- what an attacker could do with it

If you are not sure whether something counts as a security problem, email anyway.

## After you report

Voltius is maintained in spare time, so there is no fixed response time. You'll get a reply once the report has been looked at, and you'll hear back when a fix is ready. Please keep the details to yourself until a fixed version is out. If you'd like to be named in the release notes, say so in your report.

## Other repositories

This policy covers the admin dashboard. Problems in the server it talks to go to [VoltiusApp/server](https://github.com/VoltiusApp/server), problems in the apps to [VoltiusApp/voltius](https://github.com/VoltiusApp/voltius), both through the same address.
