import { useEffect, useRef, useState } from "preact/hooks";
import { notify } from "../../shell/notifications";
import { qrImage } from "../qr";
import type { Session } from "./session";

export function InvitePanel({
  session: s,
  lobby = false,
  settings = false,
}: {
  session: Session;
  lobby?: boolean;
  settings?: boolean;
}) {
  const r = s.roster;
  const input = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const [qr, setQR] = useState("");
  const link = r && r.inviteUntil > Date.now() && s.host ? s.link : "";
  useEffect(() => {
    let live = true;
    setCopied(false);
    setQR("");
    if (link)
      void qrImage(link)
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
    <section class="party-invite" id={settings ? undefined : "room-invite"}>
      {lobby && <strong>{link ? "Scan to join" : "Invite a friend"}</strong>}
      <p>
        {link
          ? "Code expires in " + Math.max(0, Math.ceil((r.inviteUntil - Date.now()) / 1000)) + "s"
          : r.inviteUntil > Date.now()
            ? "Replace the link to share from this phone."
            : "Code locked or expired"}
      </p>
      {link && (
        <>
          {qr && <img src={qr} alt="Scan to join the room" />}
          <input
            ref={input}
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
                  input.current?.select();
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
                  void navigator.share({ url: link }).catch(() => input.current?.select())
                }
              >
                Share
              </button>
            )}
            {!lobby && !s.savedRoom && (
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
            )}
          </div>
        </>
      )}
      <button
        type="button"
        disabled={!!s.savedRoom && !s.signalled}
        class={lobby && link ? "duo-link" : "duo-button"}
        onClick={() => {
          s.act("rotate");
          if (!s.savedRoom)
            notify({ id: "duo-rotate", text: "New invitation code ready", tone: "success" });
        }}
      >
        {settings ? "Replace link" : "New code"}
      </button>
    </section>
  );
}
