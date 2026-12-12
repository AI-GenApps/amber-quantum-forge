---
epic: 27-chess-accounts
task: T04-deletion-and-privacy
status: todo
commit_scope: chess
depends_on: [T02]
estimate: M
owner: agent
---

# T04 Client: delete account, privacy copy and store answers

## Checklist

- [x] Settings → "Delete my online profile" with a two-step confirm that states what is deleted; calls
      `DELETE /api/games/chess/account`, signs out of Firebase, clears the stored session and returns to
      a fresh guest. Works for guests and linked players.
- [x] Privacy policy (`apps/web/app/chess/privacy/page.tsx` and `docs-public/legal/chess-privacy-policy.md`):
      Apple and Google sign-in, what is stored (per T02), in-app deletion. Support page FAQ entry.
- [ ] App Store Connect App Privacy: add only the data types actually stored (likely none new if email is
      not kept); update in the browser and publish. Review notes: explain guest play and optional sign-in.
- [ ] Update `.agents/games/chess/` store listing and open questions.
