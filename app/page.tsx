import { redirect } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";
import { signInHref } from "@/lib/session-draft";

export default async function Home({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (typeof next === "string") redirect(signInHref(next));
  return <EntryPage large><VStack gap={4}>
    <Heading level={1}>Learn with Care Companion</Heading>
    <Text>Explore published lessons and practise at your own pace.</Text>
    <Button href="/learn" variant="primary" size="lg" label="Browse lessons" />
    <HStack gap={3} wrap="wrap">
      <Button href="/login" size="lg" label="Log in" />
      <Button href="/login?mode=signup" size="lg" label="Sign up" />
    </HStack>
    <Button href="/companion" variant="ghost" size="lg" label="Open my companion" />
  </VStack></EntryPage>;
}
