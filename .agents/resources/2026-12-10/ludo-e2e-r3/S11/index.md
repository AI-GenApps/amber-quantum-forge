# S11: coin table, 500 entry (R3 re-run)

Verdict: FAIL, S1 (loses money). The loser was debited correctly. The winner (phone) ended net -100 instead of the +450 expected (+950 payout minus 500 entry), a discrepancy of 550 coins. Also the phone sat on "Finding players..." for about 90 s after the server matched it, which blocks online play on that path.

Wallets (coins)
- Phone subject 0XOgMgPc9Gh7uauvMOZZRRE5f1A2: 10100 before the grant (phone Home showed 10100 until the Online screen refreshed); server 15100 after the +5000 grant. Phone Online screen 15100 before queueing. After the match: 15000 on the Online screen at 19:10:35 (re-read after a 30 s settle and after navigation). Net -100, expected +450.
- R3B tvprPmRiKTUuSHJ9FCfCETK7jVA2: 5000 after the grant (granted 18:33:09). After the match: 4500. Net -500, as expected for the loser.
- Phone cannot be read by name in the CLI (`player wallet` needs a registered name), so its figures are from the admin grant response and the phone UI only.

Match
- R3B queued at ticket 7c09726a-fc58-49c5-a9a5-9824820e42ac with --coin-tier 500 at 18:33:55. Matched into a652fea8-05c5-468c-9781-72215f8d5e74 at 18:34:28 (CLI output).
- Phone: Online > 2 players > Low table 500 > Find match at 18:33:43. The screen stayed on "Finding players..." until about 18:35:50, while the server had the match active from 18:34:28 (screenshot 06-phone-still-finding.png, 05-finding-players-stuck.png).
- Phone board appeared at 18:35:55 ("You, your move", match id matches). The phone's first roll came at 18:36:00, just before its 18:36:06 deadline.
- The match ran until 19:08:48 (status=finished). Winner: phone (green, seat 1). Phone results screen: "You wins!", "+100 XP - Level 4!", "1st place: You", "2nd place: Player 1". Server end state: phone 4 tokens finished, R3B 3 finished and 1 token on track.
- Match status: finished, so no fee-holding active match was left.
- Dice were not scripted for a phone win. The phone won naturally, but the scripted-dice requirement was not met.

Daily reward: NOT claimed. After the results screen, the phone stayed on the Online sheet; the scrim tap and the app back action did not close it, so I could not reach the Home screen's Daily rewards button.

Errors and alerts (HH:MM:SS local)
- 18:34:23 to 18:34:31: the runner reported "iOS runner session restarted during recording" on the phone snapshot after the match was queued. `record stop` recovered it (recording.mp4 covers 18:33:14 to 18:34:31 only).
- 18:34:28 onward: the phone still on "Finding players..." after the server matched (no error alert was shown).
- No "Couldn't reach the server" alert was seen in any screenshot I read.

Evidence
- Screens: 01-home-before.png, 02-online.png, 03-table-500-selected.png, 04-finding-match.png, 05-finding-players-stuck.png, 06-phone-still-finding.png, 07-phone-home-after.png, 08-daily-reward.png (still the Online sheet, not the daily reward)
- CLI: cli-grants-and-before.txt, cli-r3b-queue.txt, cli-match-start.txt, cli-wallets-during.txt, cli-wallets-after.txt, cli-phone-turn-1.txt, cli-loop-s11.txt, cli-loop-s11-b.txt, cli-loop-s11-c.txt, cli-match-final.txt, phone-coins-reread.txt, daily-reward-snapshot.txt, phone-results-snapshot.txt
- Recording: recording.mp4 (partial)

## Board screens for redesign
- board-01-start.png: board at the match start, "You, your move" (18:35:55).
- board-02-midgame.png: mid-game, tokens spread on both sides (19:01).
- board-03-dice-before-roll.png: phone's turn before rolling (roll button live, 19:01).
- board-04-dice-after-roll.png: after rolling a 6, legal tokens 1, 2 and 3 highlighted (19:01).
- board-05-token-moved.png: after moving green token 1, green keeps the turn on the bonus six (19:01).
- board-07-results.png: "You wins!" results screen with XP and level (19:09). Captured after the match, so it is the end state, not a mid-game shot near the end.
- A dedicated "near the end" board frame was not captured; the results frame is the nearest.
