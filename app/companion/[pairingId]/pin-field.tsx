"use client";
import { useState } from "react";
import { Checkbox } from "@/app/ui/portal/kit";

/** The PIN box in the portal look: one frame, a hint, and "Show PIN" so people can check what they typed. */
export default function PinField({ value, onChange, disabled, ref }: { value: string; onChange: (value: string) => void; disabled?: boolean; ref?: React.Ref<HTMLInputElement> }) {
  const [shown, setShown] = useState(false);
  return <div className="pt-field">
    <label className="pt-label" htmlFor="companion-pin">Your PIN</label>
    <input ref={ref} id="companion-pin" className="pt-input" type={shown ? "text" : "password"} inputMode="numeric" autoComplete="off" autoFocus
      value={value} disabled={disabled} aria-describedby="companion-pin-hint" onChange={event => onChange(event.target.value)} />
    <p className="pt-hint" id="companion-pin-hint">Enter your 4–6 digit PIN.</p>
    <Checkbox label="Show PIN" checked={shown} onChange={setShown} disabled={disabled} />
  </div>;
}
