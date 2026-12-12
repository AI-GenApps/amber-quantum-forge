---
epic: 27-chess-accounts
task: T05-device-and-testflight
status: todo
commit_scope: chess
depends_on: [T03, T04]
estimate: M
owner: agent
---

# T05 Device verification and TestFlight build

## Checklist

- [ ] Run the epic verification gate (STATUS.md) on the iPhone 12 through haiku agents, with
      `chess-admin` test players as opponents; evidence in `.agents/resources/<date>/chess-accounts/`.
- [ ] Web: the same flows with ego-browser against the deployed web build.
- [ ] Bump to version 1.1 (build 1), archive, export, `asc builds upload`, wait for VALID, and make it
      available to the TestFlight internal group. Do not submit for review unless the owner asks.
