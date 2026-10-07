"use client";

import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export default function CompanionPairingQr({ pairingUrl, disabled }: { pairingUrl: string; disabled: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  const [error, setError] = useState("");

  function download() {
    setError("");
    try {
      if (!svg.current) throw new Error("QR unavailable.");
      const image = svg.current.cloneNode(true) as SVGSVGElement;
      image.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      const blob = new Blob([new XMLSerializer().serializeToString(image)], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      try {
        link.href = url;
        link.download = "care-companion-qr.svg";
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
        ref={svg}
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
      <p className="text-sm text-gray-600">Scan this QR code to open Care Companion. The PIN is still required to connect.</p>
      <button type="button" onClick={download} disabled={disabled} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-60">
        Download QR
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
