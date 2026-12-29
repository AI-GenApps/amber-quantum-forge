import { useEffect, useState } from "preact/hooks";
import { toDataURL } from "qrcode";
import { notify } from "../../shell/notifications";
import type { Session } from "./session";

export function InvitePanel({ session: s }: { session: Session }) {
  const r = s.roster;
  const [copied, setCopied] = useState(false);
  const [qr, setQR] = useState("");
  const link = r?.inviteUntil && s.host ? s.link : "";
  useEffect(() => {
    let live = true;
    setCopied(false);
    setQR("");
    if (link)
      void toDataURL(link, { width: 480, margin: 4 })
        .then((url) => {
          if (live) setQR(url);
        })
        .catch(() => {
          if (live) s.fail("Couldn’t create the code. Try again.");
        });
    return () => {
      live = false;
    };
  }, [link, s]);
  if (!r || !s.host || r.members.length >= r.limit) return null;
  return (
    <section class="party-invite" id="room-invite">
      <p>
        {link
          ? "Code expires in " + Math.max(0, Math.ceil((r.inviteUntil - Date.now()) / 1000)) + "s"
          : "Code locked or expired"}
      </p>
      {link && (
        <>
          {qr && <img src={qr} alt="Scan to join the room" />}
          <input
            aria-label="Invitation link"
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div class="party-row">
            <button
              type="button"
              class="duo-button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                  notify({ id: "duo-copy", text: "Invitation link copied", tone: "success" });
                } catch {
                  document.querySelector<HTMLInputElement>(".party input")?.select();
                }
              }}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
            {typeof navigator.share === "function" && (
              <button
                type="button"
                class="duo-button"
                onClick={() =>
                  void navigator
                    .share({ url: link })
                    .catch(() => document.querySelector<HTMLInputElement>(".party input")?.select())
                }
              >
                Share
              </button>
            )}
            <button
              type="button"
              class="duo-button"
              onClick={() => {
                s.act("lock");
                notify({ id: "duo-lock", text: "Invitation locked", tone: "info" });
              }}
            >
              Lock invite
            </button>
          </div>
        </>
      )}
      <button
        type="button"
        class="duo-button"
        onClick={() => {
          s.act("rotate");
          notify({ id: "duo-rotate", text: "New invitation code ready", tone: "success" });
        }}
      >
        New code
      </button>
    </section>
  );
}
