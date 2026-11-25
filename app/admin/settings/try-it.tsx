"use client";

import { useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { VStack } from "@astryxdesign/core/VStack";
import type { AppSettings } from "@/lib/app-settings-schema";

const EXAMPLES = {
  chat: ["How do I make a video call to my granddaughter?", "What medicine should I take for a headache?", "Can you tell my daughter I need help?"],
  help: ["I can't find the search box.", "The screen looks different on my phone.", "What is my Wi-Fi password?"],
};

/** Runs the UNSAVED draft on a fictional sample learner (one AI request) and shows the result. */
export default function TryIt({ settings, assistant }: { settings: AppSettings; assistant: "chat" | "help" }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ reply: string; instructions: string; sample: string } | null>(null);
  const [error, setError] = useState("");

  async function run() {
    if (busy || !message.trim()) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/admin/settings/try", {
        method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
        body: JSON.stringify({ settings, assistant, message: message.trim() }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError([body.error ?? "The preview could not be completed.", ...(Array.isArray(body.errors) ? body.errors : [])].join(" "));
        return;
      }
      setResult(body);
    } catch {
      setError("The preview could not be completed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card padding={6}>
      <VStack gap={4} maxWidth={720}>
        <VStack gap={1}>
          <Heading level={3} accessibilityLevel={2}>Try it</Heading>
          <Text color="secondary">
            Test your <Text weight="bold">unsaved</Text> changes with a fictional learner ({assistant === "chat" ? "“Daw Sample” with sample profile, health and home details" : "the built-in Google Maps lesson, step 3, answered No"}).
            Uses one AI request. Photos and web search are not part of the preview.
          </Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          {EXAMPLES[assistant].map(example => <Button key={example} isDisabled={busy} onClick={() => setMessage(example)} label={example} />)}
        </HStack>
        <TextArea label="Sample question" rows={3} maxLength={1000} value={message} isDisabled={busy} onChange={setMessage} />
        <HStack><Button variant="primary" isLoading={busy} isDisabled={!message.trim()} onClick={() => void run()} label="Try with my changes" /></HStack>
        {error && <Banner role="alert" status="error" title={error} collapsible={false} />}
        {result && (
          <VStack gap={3} role="status">
            <Heading level={4} accessibilityLevel={3}>Reply</Heading>
            <Card padding={4} variant="muted"><Text>{result.reply}</Text></Card>
            <Collapsible trigger={<Text weight="semibold">Show the exact instructions sent to the AI</Text>} defaultIsOpen={false}>
              <CodeBlock code={result.instructions} hasLanguageLabel={false} />
            </Collapsible>
          </VStack>
        )}
      </VStack>
    </Card>
  );
}
