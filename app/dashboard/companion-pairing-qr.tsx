"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

// The QR code itself stays pure black on white (bgColor/fgColor): scanners need that contrast, and it
// does not follow the theme.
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
    <VStack gap={3} hAlign="start">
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
      <Text type="supporting" color="secondary">Scan this QR code to open Care Companion. The PIN is still required to connect.</Text>
      <Button onClick={() => void download()} isDisabled={disabled} label="Download QR (PNG)" />
      {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
    </VStack>
  );
}
