import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { onlineText } from "./messages/online";
import { useMenuBack } from "./party/Sheet";
import "./scanner.css";
import { publicOrigin } from "./origin";
export function environmentError(text: string) {
  try {
    const url = new URL(text.trim());
    if (import.meta.env.VITE_DUO_OTHER?.split(",").includes(url.origin))
      return import.meta.env.MODE === "staging"
        ? onlineText.otherIsProduction
        : onlineText.otherIsStaging;
  } catch {
    return null;
  }
  return null;
}

export function invitation(text: string) {
  try {
    const url = new URL(text.trim());
    if (
      (url.origin === publicOrigin() ||
        (import.meta.env.VITE_DUO_MOBILE === "true" &&
          url.origin === import.meta.env.VITE_DUO_ALIAS)) &&
      (url.pathname === "/" || url.pathname === "/join") &&
      !url.search &&
      !url.username &&
      !url.password &&
      /^#(join|party)=[a-f0-9]{64}\.[a-f0-9]{64}$/.test(url.hash)
    )
      return url.hash.startsWith("#party=")
        ? import.meta.env.VITE_DUO_PARTY === "true"
          ? url.hash.slice(1)
          : null
        : url.hash.slice(6);
  } catch {
    return null;
  }
  return null;
}
export function scanArea(
  width: number,
  height: number,
  view: Pick<DOMRect, "width" | "height" | "left" | "top">,
  guide: Pick<DOMRect, "width" | "left" | "top">,
) {
  const scale = Math.min(width / view.width, height / view.height);
  return {
    x: (width - view.width * scale) / 2 + (guide.left - view.left) * scale,
    y: (height - view.height * scale) / 2 + (guide.top - view.top) * scale,
    size: guide.width * scale,
  };
}
type Props = {
  read?: (text: string) => string | null;
  join: (invite: string, scanned: boolean) => void;
  close: (paste: boolean) => void;
};
export function Scanner({ join, close, read }: Props) {
  const guide = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const exit = useRef<(paste?: boolean, invite?: string) => void>(() => {});
  const [message, setMessage] = useState<string>(read ? onlineText.pointTv : onlineText.pointPhone);
  const [torch, setTorch] = useState<MediaStreamTrack>();
  const [light, setLight] = useState(false);
  useMenuBack(() => exit.current());
  useLayoutEffect(() => {
    const el = dialog.current;
    const video = ref.current;
    const target = guide.current;
    if (!el || !video || !target) return;
    el.showModal();
    video.playsInline = true;
    video.muted = true;
    const browser = history.state?.duo;
    if (browser) history.pushState({ ...history.state, scanner: true }, "");
    let stream: MediaStream | undefined;
    let disposed = false;
    let timer = 0;
    const stop = () => {
      clearTimeout(timer);
      for (const track of stream?.getTracks() ?? []) track.stop();
      video.srcObject = null;
    };
    const finish = (paste = false, invite?: string) => {
      if (disposed) return;
      disposed = true;
      stop();
      el.close();
      if (browser && history.state?.scanner) {
        if (invite) window.addEventListener("popstate", () => join(invite, true), { once: true });
        history.back();
      } else if (invite) join(invite, true);
      close(paste);
    };
    exit.current = finish;
    const back = () => finish();
    const hidden = () => {
      if (document.hidden) finish();
    };
    window.addEventListener("popstate", back);
    window.addEventListener("pagehide", back);
    document.addEventListener("visibilitychange", hidden);
    const fail = (e: unknown) => {
      stop();
      if (disposed) return;
      setTorch(undefined);
      setMessage(
        read
          ? onlineText.cameraTv
          : e instanceof DOMException && e.name === "NotAllowedError"
            ? onlineText.cameraBlocked
            : onlineText.cameraPaste,
      );
    };
    const start = async () => {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      if (disposed) return stop();
      video.srcObject = stream;
      await video.play();
      if (disposed) return;
      const track = stream.getVideoTracks()[0];
      const caps = track?.getCapabilities?.();
      if (caps && "torch" in caps && caps.torch) setTorch(track);
      const { default: decode } = await import("jsqr");
      const canvas = document.createElement("canvas");
      const side = 480;
      canvas.width = canvas.height = side;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw Error("Camera unavailable");
      const frame = () => {
        if (disposed) return;
        try {
          const { x, y, size } = scanArea(
            video.videoWidth,
            video.videoHeight,
            video.getBoundingClientRect(),
            target.getBoundingClientRect(),
          );
          if (size && video.readyState >= 2) {
            ctx.drawImage(video, x, y, size, size, 0, 0, side, side);
            const result = decode(ctx.getImageData(0, 0, side, side).data, side, side, {
              inversionAttempts: "dontInvert",
            });
            if (result) {
              const invite = (read ?? invitation)(result.data);
              if (invite) return finish(false, invite);
              setMessage(
                (import.meta.env.VITE_DUO_MOBILE === "true" && environmentError(result.data)) ||
                  (read ? onlineText.scanTvCode : onlineText.wrongCode),
              );
            }
          }
          timer = window.setTimeout(frame, 180);
        } catch (error) {
          fail(error);
        }
      };
      frame();
    };
    if (document.hidden) finish();
    else void start().catch(fail);
    return () => {
      disposed = true;
      stop();
      el.close();
      window.removeEventListener("popstate", back);
      window.removeEventListener("pagehide", back);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [join]);
  return (
    <dialog
      class="scanner"
      ref={dialog}
      aria-label={read ? onlineText.scanTv : onlineText.scanJoin}
      onCancel={(e) => {
        e.preventDefault();
        exit.current();
      }}
    >
      <div class="scan-top">
        <strong>{read ? onlineText.scanTv : onlineText.scanJoin}</strong>
        <button
          class="duo-button"
          type="button"
          aria-label={onlineText.closeCamera}
          onClick={() => exit.current()}
        >
          ×
        </button>
      </div>
      <video
        muted
        playsInline
        ref={ref}
        aria-label={read ? onlineText.scanTv : onlineText.scanInvitation}
      />
      <div ref={guide} class="scan-target" />
      <div class="scan-bottom">
        <div role="status">{message}</div>
        <div class="scan-actions">
          <button type="button" class="duo-button" onClick={() => exit.current(true)}>
            {read ? onlineText.enterCode : onlineText.pasteLink}
          </button>
          {torch && (
            <button
              class="duo-button"
              aria-pressed={light}
              type="button"
              onClick={async () => {
                try {
                  await torch.applyConstraints({
                    advanced: [{ torch: !light } as MediaTrackConstraintSet],
                  });
                  setLight(!light);
                } catch {
                  setMessage(onlineText.lightFailed);
                  setTorch(undefined);
                }
              }}
            >
              {onlineText.light}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
