"use client";

import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { VStack } from "@astryxdesign/core/VStack";
import CompanionLogo from "@/app/companion-logo";
import { themes } from "../../astryx-themes";

/**
 * Frame for sign-in and connect screens (Astryx "login" template): the brand line above one
 * centred card on the plain page background. Nothing else competes with the task.
 * `large` is for parent (older adult) screens: the care-large theme, 18px text and 48px controls.
 */
export default function EntryPage({ children, large = false }: { children: React.ReactNode; large?: boolean }) {
  const frame = (
    <Center role="main" axis="both" padding={4} minHeight="100dvh">
      <VStack gap={4} hAlign="stretch" width="100%" maxWidth={440}>
        <HStack gap={2} hAlign="center" vAlign="center">
          <Icon icon={CompanionLogo} size="lg" />
          <Text type="large" weight="bold">Care Companion</Text>
        </HStack>
        <Card padding={6} width="100%">{children}</Card>
      </VStack>
    </Center>
  );
  return large ? <Theme theme={themes["care-large"]} mode="light">{frame}</Theme> : frame;
}
