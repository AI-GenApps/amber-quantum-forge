import { useEffect, useRef, useState } from "preact/hooks";
import { fill } from "../../i18n";
import { notify } from "../../shell/notifications";
import { qrImage } from "../qr";
import { partyText } from "./messages/party";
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
          if (live) s.fail(partyText.codeFailed);
        });
    return () => {
      live = false;
    };
  }, [link, s]);
  if (!r || !s.host || r.members.length >= r.limit) return null;
  return (
    <section class="party-invite" id={settings ? undefined : "room-invite"}>
      {lobby && <strong>{link ? partyText.scanToJoin : partyText.inviteFriend}</strong>}
      <p>
        {link
          ? fill(partyText.codeExpires, {
              n: Math.max(0, Math.ceil((r.inviteUntil - Date.now()) / 1000)),
            })
          : r.inviteUntil > Date.now()
            ? partyText.replaceToShare
            : partyText.codeLocked}
      </p>
      {link && (
        <>
          {qr && <img src={qr} alt={partyText.scanRoom} />}
          <input
            ref={input}
            aria-label={partyText.invitationLink}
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
                  notify({ id: "duo-copy", text: partyText.linkCopied, tone: "success" });
                } catch {
                  input.current?.select();
                }
              }}
            >
              {copied ? partyText.copied : partyText.copyLink}
            </button>
            {typeof navigator.share === "function" && (
              <button
                type="button"
                class="duo-button"
                onClick={() =>
                  void navigator.share({ url: link }).catch(() => input.current?.select())
                }
              >
                {partyText.share}
              </button>
            )}
            {!lobby && !s.savedRoom && (
              <button
                type="button"
                class="duo-button"
                onClick={() => {
                  s.act("lock");
                  notify({ id: "duo-lock", text: partyText.inviteLocked, tone: "info" });
                }}
              >
                {partyText.lockInvite}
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
            notify({ id: "duo-rotate", text: partyText.newCodeReady, tone: "success" });
        }}
      >
        {settings ? partyText.replaceLink : partyText.newCode}
      </button>
    </section>
  );
}
