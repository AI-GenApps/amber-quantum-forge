import { toDataURL } from "qrcode";

export function qrImage(text: string) {
  return toDataURL(text, { width: 480, margin: 4 });
}
