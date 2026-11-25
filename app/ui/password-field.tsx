"use client";

import { useState } from "react";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  description?: string;
  /** An error shown under the field (and announced), e.g. a password rule. */
  error?: string;
  isDisabled?: boolean;
  hasAutoFocus?: boolean;
  inputMode?: "numeric";
  size?: "md" | "lg";
  /** Words on the reveal checkbox, e.g. "Show PIN". */
  showLabel?: string;
  ref?: React.Ref<HTMLInputElement>;
};

/** A password or PIN field with a "Show password" checkbox, so people can check what they typed. */
export default function PasswordField({ showLabel = "Show password", error, size = "lg", ...field }: Props) {
  const [shown, setShown] = useState(false);
  return (
    <VStack gap={1}>
      <TextInput
        {...field}
        size={size}
        type={shown ? "text" : "password"}
        status={error ? { type: "error", message: error } : undefined}
      />
      <CheckboxInput label={showLabel} value={shown} onChange={setShown} isDisabled={field.isDisabled} />
    </VStack>
  );
}
