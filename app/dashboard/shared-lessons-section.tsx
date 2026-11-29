"use client";

import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import CourseLibrarySection from "./course-library-section";
import type { PrivateSharedLesson } from "./private-shares";

export default function SharedLessonsSection({ profileId, privateShares }: {
  profileId?: string;
  privateShares: PrivateSharedLesson[] | null;
}) {
  const matches = privateShares?.filter(item => !profileId || item.profileId === profileId);
  return <VStack gap={4}>
    <CourseLibrarySection sharedOnly profileId={profileId} />
    <Heading level={3} accessibilityLevel={2}>Privately published lessons</Heading>
    {!matches ? <Text role="alert">Could not load privately shared lessons.</Text>
      : matches.length === 0 ? <Text>No privately published lessons shared.</Text>
      : <List hasDividers>{matches.map(item => <ListItem key={item.grant} href={`/courses/published/${item.courseId}`}
        label={item.title} description={profileId ? `Edition ${item.version}` : `${item.person} · Edition ${item.version}`} />)}</List>}
  </VStack>;
}
