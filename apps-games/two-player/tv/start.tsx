import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { ready } from "../../two-player-shared/src/i18n";
import { rich } from "../../two-player-shared/src/i18n/rich";
import { tvText } from "../../two-player-shared/src/messages/tv";
import { qrImage } from "../../two-player-shared/src/online/qr";
import { connect, type Display } from "./connect";
import "./tv.css";
import { Backdrop } from "./Atmosphere";
import { Room } from "./Room";

function Pair({ code }: { code?: string | undefined }) {
  const [qr, set] = useState("");
  useEffect(() => {
    if (code) void qrImage(location.origin + "/join#tv=" + code).then(set);
  }, [code]);
  return (
    <div class="tv-pair">
      <div>
        <h1>{rich(tvText.pairTitle, { br: <br /> })}</h1>
        <ol>
          <li>{tvText.openOnPhone}</li>
          <li>{rich(tvText.goToRoom, { button: <b>{tvText.showOnTv}</b> })}</li>
          <li>{tvText.scanCode}</li>
        </ol>
        <button type="button" onClick={() => leave()}>
          {tvText.newCode}
        </button>
      </div>
      <div class="tv-card tv-qr">
        {qr && <img src={qr} alt={tvText.connectTv} />}
        <b>{code ? code.slice(0, 3) + " " + code.slice(3) : tvText.connecting}</b>
      </div>
    </div>
  );
}
function Tv({ frame, code, retry }: Display) {
  return (
    <main class="tv">
      <Backdrop calm={!!frame?.stream && frame.live} />
      {frame ? (
        <Room frame={frame} leave={() => leave()} />
      ) : (
        !retry && <Pair key={code} code={code} />
      )}
      {retry && (
        <span class="tv-retry" role="status">
          {tvText.reconnecting}
        </span>
      )}
    </main>
  );
}
await ready();
const root = document.getElementById("app")!;
const leave = connect((d) => render(<Tv {...d} />, root));

window.addEventListener("keydown", (e) => {
  if (
    e.key.startsWith("Arrow") ||
    (e.key === "Enter" && document.activeElement === document.body)
  ) {
    e.preventDefault();
    const buttons = document.querySelectorAll("button");
    const next = e.key === "ArrowRight" || e.key === "ArrowDown";
    buttons[next && document.activeElement === buttons[0] ? 1 : 0]?.focus();
  }
});
