import QRCode from "qrcode";
import { getAppOrigin, studentQrUrl } from "./app-url";

/** Render a student's opaque QR token as a printable PNG data URL. */
export async function studentQrDataUrl(token: string): Promise<string> {
  const origin = await getAppOrigin();
  return QRCode.toDataURL(
    origin ? studentQrUrl(origin, token) : `ot://student/${token}`,
    {
      width: 320,
      margin: 1,
      errorCorrectionLevel: "M",
    },
  );
}
