"use client";

import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Center } from "@astryxdesign/core/Center";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { themes } from "../astryx-themes";
import { VStack } from "@astryxdesign/core/VStack";
import { CarFront, Languages, MapPin } from "lucide-react";
import CaregiverHeader from "./ui/caregiver-header";
import DraftStart from "./courses/draft-start";

const sampleCourses = [
  { title: "Using Google Translate", illustration: Languages },
  { title: "Using Google Maps", illustration: MapPin },
  { title: "Booking a Grab ride", illustration: CarFront },
];

export default function LearningHome({ signedIn, approved, administrator, children }: {
  signedIn: boolean;
  approved: boolean;
  administrator: boolean;
  children: React.ReactNode;
}) {
  return <Theme theme={themes["care-large"]} mode="light">
    <Center axis="horizontal">
      <VStack width="100%" maxWidth={960} padding={4} gap={6}>
        <CaregiverHeader active="explore" signedIn={signedIn} approved={approved} administrator={administrator} />
        <VStack as="main" gap={6}>
          <VStack gap={3}>
            <Heading level={1}>Learn with Care Companion</Heading>
            <Text>Explore published lessons and practise at your own pace.</Text>
            {approved && <HStack gap={2} wrap="wrap">
              <DraftStart />
              <Button href="/dashboard?library=1" label="Browse caregiver lesson catalogue" />
            </HStack>}
          </VStack>
          <VStack as="section" aria-labelledby="featured-lessons" gap={3}>
            <Heading id="featured-lessons" level={2}>Featured lesson samples</Heading>
            <Text color="secondary">These examples are placeholders and aren’t available to open.</Text>
            <Grid columns={{ minWidth: 200, max: 3 }} gap={3}>
              {sampleCourses.map(({ title, illustration }) => <Card key={title} padding={4}>
                <VStack gap={3}>
                  <Icon icon={illustration} size="lg" />
                  <Heading level={3}>{title}</Heading>
                </VStack>
              </Card>)}
            </Grid>
          </VStack>
          {children}
        </VStack>
      </VStack>
    </Center>
  </Theme>;
}
