import { Button } from "@astryxdesign/core/Button";
import { Center } from "@astryxdesign/core/Center";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";

export default function CourseFrame({ section, children }: { section: "mine" | "shared"; children: React.ReactNode }) {
  return <Center axis="horizontal">
    <VStack as="main" width="100%" maxWidth={960} padding={4} gap={5}>
      <HStack as="nav" aria-label="Course Library" gap={2} wrap="wrap">
        <Button href="/" label="Explore" variant="ghost" />
        <Button href="/courses" label="My courses" variant={section === "mine" ? "primary" : "ghost"} aria-current={section === "mine" ? "page" : undefined} />
        <Button href="/courses?section=shared" label="Shared courses" variant={section === "shared" ? "primary" : "ghost"} aria-current={section === "shared" ? "page" : undefined} />
      </HStack>
      {children}
    </VStack>
  </Center>;
}
