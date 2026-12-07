"use client";

import { useRef, useState } from "react";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";
import { Sheet } from "@/app/ui/portal/kit";
import { QrGlyph } from "@/app/ui/portal/line-art";

export const lessonQrCopy = {
  en: {
    open: "QR code", title: "Lesson QR code", scan: "Scan to open this lesson",
    download: "Download QR card (PNG)", close: "Close", error: "Could not make the QR card. Please try again.",
  },
  my: {
    open: "QR ကုဒ်", title: "သင်ခန်းစာ QR ကုဒ်", scan: "ဤသင်ခန်းစာကို ဖွင့်ရန် စကင်ဖတ်ပါ",
    download: "QR ကတ် ဒေါင်းလုဒ်ရယူရန် (PNG)", close: "ပိတ်ရန်", error: "QR ကတ် မပြုလုပ်နိုင်ပါ။ ထပ်ကြိုးစားပါ။",
  },
};

/** Greedy word wrap (Burmese has no spaces, so words come from Intl.Segmenter); the last kept line gets "…". */
export function wrapTitle(text: string, measure: (value: string) => number, maxWidth: number, maxLines: number) {
  const words = typeof Intl.Segmenter === "function"
    ? [...new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)].map(part => part.segment)
    : text.split(/(\s+)/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && measure(line + word) > maxWidth) { lines.push(line.trimEnd()); line = word.trimStart(); }
    else line += word;
  }
  if (line.trim()) lines.push(line.trimEnd());
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && measure(last + "…") > maxWidth) last = last.slice(0, -1);
  kept[maxLines - 1] = last.trimEnd() + "…";
  return kept;
}

// The card is a picture for print and chat, not UI: fixed pixels and colours (QR stays pure black on white).
const W = 1080, H = 1500, PAD = 96, QR = 720;
function drawCard(qr: HTMLCanvasElement, title: string, scan: string, host: string, font: string) {
  const card = document.createElement("canvas");
  card.width = W; card.height = H;
  const c = card.getContext("2d");
  if (!c) throw new Error("QR unavailable.");
  c.fillStyle = "#ffffff"; c.fillRect(0, 0, W, H);
  c.textAlign = "center"; c.textBaseline = "alphabetic";
  c.fillStyle = "#0F5E59"; c.font = `600 40px ${font}`; c.fillText("Care Companion", W / 2, 144);
  c.fillStyle = "#1F2A28"; c.font = `600 60px ${font}`;
  wrapTitle(title, value => c.measureText(value).width, W - PAD * 2, 3).forEach((line, i) => c.fillText(line, W / 2, 248 + i * 88));
  c.imageSmoothingEnabled = false;
  c.drawImage(qr, (W - QR) / 2, 480, QR, QR);
  c.fillStyle = "#1F2A28"; c.font = `400 44px ${font}`; c.fillText(scan, W / 2, 1296, W - PAD * 2);
  c.fillStyle = "#0F5E59"; c.font = `600 40px ${font}`; c.fillText(host, W / 2, 1376);
  return new Promise<Blob>((resolve, reject) => card.toBlob(blob => blob ? resolve(blob) : reject(new Error("QR unavailable.")), "image/png"));
}

/** "QR code" button for a public lesson: shows the lesson's QR large, and downloads a print-ready card. */
export default function LessonQr({ path, title, language, lessonId }: {
  path: string; title: string; language: "en" | "my"; lessonId: string;
}) {
  const t = lessonQrCopy[language];
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);

  async function download(button: HTMLElement) {
    setError("");
    try {
      if (!canvas.current) throw new Error("QR unavailable.");
      const blob = await drawCard(canvas.current, title, t.scan, new URL(url).host, getComputedStyle(button).fontFamily);
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      try {
        link.href = href;
        link.download = `lesson-qr-${language}-${lessonId}.png`;
        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
      }
    } catch { setError(t.error); }
  }

  return <>
    {/* Same address as "Copy lesson link". */}
    <button type="button" className="pt-btn is-soft" lang={language} onClick={() => setUrl(new URL(path, window.location.origin).href)}>
      <QrGlyph />{t.open}
    </button>
    {url && <Sheet label={t.title} onClose={() => setUrl("")}>
      <h2 className="pt-h3" lang={language}>{title}</h2>
      <figure className="pt-qr">
        <QRCodeSVG value={url} size={288} level="Q" marginSize={4} bgColor="#ffffff" fgColor="#000000"
          title={t.title} role="img" className="pt-qr-code" />
        <QRCodeCanvas ref={canvas} value={url} size={1024} level="Q" marginSize={4} bgColor="#ffffff" fgColor="#000000"
          className="hidden" aria-hidden="true" />
        <figcaption className="pt-hint" lang={language}>{t.scan}</figcaption>
      </figure>
      <button type="button" className="pt-btn is-primary" lang={language} onClick={event => void download(event.currentTarget)}>{t.download}</button>
      {error && <p className="pt-notice is-error" role="alert" lang={language}>{error}</p>}
      <button type="button" className="pt-btn is-ghost" lang={language} onClick={() => setUrl("")}>{t.close}</button>
    </Sheet>}
  </>;
}
