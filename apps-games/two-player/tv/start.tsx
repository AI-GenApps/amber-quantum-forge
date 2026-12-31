import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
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
        <h1>
          Put your room
          <br />
          on the big screen
        </h1>
        <ol>
          <li>Open Thumbfoolery on your phone</li>
          <li>
            Go to your room, tap <b>Show on TV</b>
          </li>
          <li>Scan this code, or type it in</li>
        </ol>
        <button type="button" onClick={() => leave()}>
          New code
        </button>
      </div>
      <div class="tv-card tv-qr">
        {qr && <img src={qr} alt="Connect TV" />}
        <b>{code ? code.slice(0, 3) + " " + code.slice(3) : "Connecting…"}</b>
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
          Reconnecting…
        </span>
      )}
    </main>
  );
}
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
