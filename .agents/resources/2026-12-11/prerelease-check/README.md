# Pre-release device check, 2026-12-11 (iPhone 12, debug build at bd1eca06)

- A lobby: PASS (01).
- B "Join failed" dialog: PASS, one gold card, no extra full-height outline (02). Fix a512bafe.
- C 2-player vs computer: PASS, you red bottom-left, computer yellow top-right, other two corners empty (03).
- D pause dialog: PASS, no extra outline (04).
- E online friends room 2-player (admin CLI joined as P1B): PASS, phone red bottom-left, opponent yellow top-right (05, 06).
- Note: online Quit sends `surrender`, which the server rejects with 422 `ludo_invalid_command`; surrender is deferred by owner decision (open-questions 2026-12-10), so the match stays active and the lobby offers "Resume online match" until turn timeouts forfeit the seat (07).
