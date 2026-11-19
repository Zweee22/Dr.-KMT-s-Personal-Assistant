"use client";

import { useState, type InputHTMLAttributes, type Ref } from "react";
import Icon from "@/app/ui/icons";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  ref?: Ref<HTMLInputElement>;
  /** Visible words on the toggle, e.g. "Show" / "Hide". */
  showText?: string;
  hideText?: string;
  /** Full name for screen readers, e.g. "Show password". */
  showLabel?: string;
  hideLabel?: string;
};

/** A password/PIN field with a Show/Hide button, so people can check what they typed. */
export default function PasswordInput({ showText = "Show", hideText = "Hide", showLabel = "Show password", hideLabel = "Hide password", className = "", ...input }: Props) {
  const [shown, setShown] = useState(false);
  return (
    <span className="cc-password">
      <input {...input} type={shown ? "text" : "password"} className={className} />
      <button
        type="button"
        className="cc-password-toggle"
        aria-label={shown ? hideLabel : showLabel}
        disabled={input.disabled}
        onClick={() => setShown(value => !value)}
      >
        <Icon name={shown ? "eyeOff" : "eye"} size={20} />
        <span aria-hidden="true">{shown ? hideText : showText}</span>
      </button>
    </span>
  );
}
