"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";

export default function CompanionPairingQr({ pairingUrl, disabled }: { pairingUrl: string; disabled: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");

  async function download() {
    setError("");
    try {
      if (!canvas.current) throw new Error("QR unavailable.");
      const image = document.createElement("canvas");
      image.width = image.height = 1024;
      const context = image.getContext("2d");
      if (!context) throw new Error("QR unavailable.");
      context.imageSmoothingEnabled = false;
      context.drawImage(canvas.current, 0, 0, 1024, 1024);
      const blob = await new Promise<Blob>((resolve, reject) => {
        image.toBlob(value => value ? resolve(value) : reject(new Error("QR unavailable.")), "image/png");
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      try {
        link.href = url;
        link.download = "care-companion-qr.png";
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch { setError("Could not download the QR code. Please try again."); }
  }

  return (
    <div className="space-y-3">
      <QRCodeSVG
        value={pairingUrl}
        size={288}
        level="Q"
        marginSize={4}
        bgColor="#ffffff"
        fgColor="#000000"
        title="Care Companion pairing QR code"
        role="img"
        className="h-auto max-w-full"
      />
      <QRCodeCanvas ref={canvas} value={pairingUrl} size={1024} level="Q" marginSize={4} bgColor="#ffffff" fgColor="#000000" className="hidden" aria-hidden="true" />
      <p className="text-sm text-gray-600">Scan this QR code to open Care Companion. The PIN is still required to connect.</p>
      <button type="button" onClick={() => void download()} disabled={disabled} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-60">
        Download QR (PNG)
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
