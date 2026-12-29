import type { Page } from "@playwright/test";
export async function fakeCamera(page: Page, image: string) {
  await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Missing canvas");
    const video = canvas.captureStream(10);
    const frame = setInterval(() => {
      const guide = document.querySelector(".scan-target")?.getBoundingClientRect();
      if (!guide) return;
      const side = guide.width * 0.85;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(
        img,
        guide.left + (guide.width - side) / 2,
        guide.top + (guide.width - side) / 2,
        side,
        side,
      );
    }, 75);
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => video });
    Object.defineProperty(window, "cameraOff", {
      get: () => {
        const stopped = video.getTracks().every((t) => t.readyState === "ended");
        if (stopped) clearInterval(frame);
        return stopped;
      },
    });
  }, image);
}
