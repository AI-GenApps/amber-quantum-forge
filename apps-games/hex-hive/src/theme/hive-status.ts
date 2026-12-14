export const hiveStatusCss = `
.hh-hud {
  grid-area:hud; display:grid; width:100%; max-width:560px; margin-inline:auto;
  grid-template-columns: 19% 1.25fr 1fr .73fr; align-items:center;
  padding:6px 12px 10px 6px; border-radius:22px;
  background:linear-gradient(115deg,#61390f80,transparent 65%), var(--wg-color-surface);
  border:1px solid var(--wg-color-border); box-shadow:inset 0 1px #ffdb8920,0 5px 16px #18080035;
}
.hh-companion { display:grid; place-items:center; min-width:0; pointer-events:none; }
.hh-bee { display:block; width:100%; max-width:120px; margin-inline:auto; overflow:visible; filter: drop-shadow(0 3px 1px #1a090550); }
.hh-companion .hh-bee { max-width:74px; }
.hh-stat { display:grid; gap:3px; min-width:0; padding-left:8px; }
.hh-stat-label { color:var(--wg-color-text-muted); font-weight:600; font-size:11px; letter-spacing:.09em; text-transform:uppercase; }
.hh-stat-value { font-family:var(--wg-font-display); font-weight:800; font-size:16px; font-variant-numeric:tabular-nums; line-height:1.15; overflow-wrap:anywhere; }
.hh-stat:nth-child(2) .hh-stat-value { font-size:clamp(18px,5.1vw,22px); color:var(--wg-color-accent); }
.hh-progress { grid-column:1/-1; display:flex; align-items:center; gap:9px; padding:8px 0 0 6px; margin-top:4px; border-top:1px solid var(--wg-color-border); }
.hh-progress .hh-stat-value { display:flex; gap:6px; align-items:center; font-size:14px; }
.hh-progress b { display:grid; place-items:center; width:25px; height:26px; background:var(--wg-color-accent); color:#2b1a06; clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%); }
.hh-track { display:flex; margin-left:auto; flex:1; max-width:180px; gap:3px; }
.hh-track i { display:block; flex:1; height:7px; background:var(--wg-color-border); border-radius:4px; }
.hh-track .filled { background:var(--wg-color-accent); box-shadow:0 0 6px #ffc14735; }
[data-contrast="high"] .hh-hud { background:#000; border-color:white; }
@media (max-width:365px), (max-height:680px) {
  .hh-hud { padding:3px 8px 6px 2px; grid-template-columns:16% 1.15fr 1fr .75fr; }
  .hh-stat-label { font-size:10px; }
  .hh-stat-value, .hh-stat:nth-child(2) .hh-stat-value { font-size:14px; }
  .hh-progress { padding-top:4px; gap:6px; }
  .hh-companion .hh-bee { max-width:48px; }
}
@media (orientation:portrait) {
  .hh-game { --hh-chrome:216px; }
  .hh-game--pad { --hh-chrome:320px; }
}
@media (min-width:1024px) and (min-height:601px) {
  .hh-hud { grid-template-columns:repeat(3,1fr); padding:18px; row-gap:14px; }
  .hh-companion { grid-column:1/-1; }
  .hh-companion .hh-bee { max-width:112px; }
  .hh-progress { padding-top:16px; }
  .hh-stat { padding-left:0; }
  .hh-stat:nth-child(2) .hh-stat-value { font-size:18px; }
}
@media (orientation:landscape) and (max-height:600px) {
  .hh-progress .hh-stat-label { display:none; }
  .hh-gamebar { gap:3px; }
}
@keyframes hh-skip { 45% {transform:translateY(-5px) rotate(8deg)} }
@keyframes hh-flutter { 50% { transform:rotate(12deg) } }
@keyframes hh-sigh { 50% {transform:translateY(3px) scale(.96)} }
@media (prefers-reduced-motion:no-preference) {
  [data-motion="full"] .hh-bee--pleased, [data-motion="full"] .hh-bee--crowned { animation:hh-skip 270ms ease-out; }
  [data-motion="full"] .hh-bee--relieved { animation:hh-sigh 280ms ease-out; }
  [data-motion="full"] .hh-bee--pleased .hh-wing { transform-origin:25px 67px; animation:hh-flutter 90ms 3; }
}
`;
