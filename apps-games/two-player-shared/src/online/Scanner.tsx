import { useEffect, useRef, useState } from "preact/hooks";
import { publicOrigin } from "./origin";
export function invitation(text: string) {
  try {
    const url = new URL(text.trim());
    if (
      url.origin === publicOrigin() &&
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
export function Scanner({ join }: { join: (invite: string) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState("Point your camera at your friend’s code.");
  useEffect(() => {
    let disposed = false;
    let stream: MediaStream | undefined;
    let timer = 0;
    const stop = () =>
      stream?.getTracks().forEach((t) => {
        t.stop();
      });
    async function scan() {
      const video = ref.current;
      if (!video) return;
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      if (disposed) return stop();
      video.srcObject = stream;
      await video.play();
      const { default: decode } = await import("jsqr");
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw Error("Camera unavailable");
      const frame = () => {
        if (disposed) return;
        if (video.videoWidth && video.videoHeight) {
          const w = 640;
          canvas.width = w;
          const h = Math.round((w * video.videoHeight) / video.videoWidth);
          canvas.height = h;
          ctx.drawImage(video, 0, 0, w, h);
          const result = decode(ctx.getImageData(0, 0, w, h).data, w, h);
          if (result) {
            const invite = invitation(result.data);
            if (invite) {
              stop();
              join(invite);
              return;
            }
            setMessage("That code isn’t a game invitation. Try another.");
          }
        }
        timer = window.setTimeout(frame, 200);
      };
      frame();
    }
    void scan().catch(() => {
      stop();
      if (!disposed) setMessage("Camera unavailable. Paste your invitation link instead.");
    });
    return () => {
      disposed = true;
      clearTimeout(timer);
      stop();
    };
  }, [join]);
  return (
    <>
      <video ref={ref} muted playsInline aria-label="Scan invitation" />
      <p role="status">{message}</p>
    </>
  );
}
