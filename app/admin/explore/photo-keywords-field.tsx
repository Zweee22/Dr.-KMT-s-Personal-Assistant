'use client';
import { useState } from 'react';
import { TextInput } from '@astryxdesign/core/TextInput';

/** Comma-separated "Photo keywords" for one checkpoint; keeps the typed text while emitting a clean list. */
const parse = (text: string) => text.split(/[,،၊]/).map(item => item.trim()).filter(Boolean);
export default function PhotoKeywordsField({ value, onChange, disabled }: { value: string[] | undefined; onChange: (next: string[] | undefined) => void; disabled?: boolean }) {
  const joined = (value ?? []).join(', ');
  const [raw, setRaw] = useState(joined);
  const [seen, setSeen] = useState(joined);
  // Follow outside changes (moving checkpoints, opening another lesson) without fighting the typist.
  if (joined !== seen) { setSeen(joined); if (parse(raw).join(', ') !== joined) setRaw(joined); }
  return <TextInput label="Photo keywords" isOptional isDisabled={disabled} placeholder="e.g. router, Wi-Fi" value={raw}
    description="Words that match a caregiver's own photo to this checkpoint, such as “router” or “TV remote”. Up to 8, separated by commas; letters, numbers, spaces and hyphens only. Leave empty to match automatically from the question text."
    onChange={text => {
      const next = parse(text.slice(0, 400));
      setRaw(text.slice(0, 400)); setSeen(next.join(', ')); onChange(next.length ? next : undefined);
    }} />;
}
