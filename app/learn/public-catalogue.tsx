import CourseSearch from "./course-search";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { publicCourses } from "@/lib/explore-public";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

import { catalogueFilters, catalogueHref, type CatalogueParams } from "./catalogue-query";

export async function PublicCatalogue({ params, path, headingLevel = 2 }: {
  params: CatalogueParams;
  path: "/" | "/learn";
  headingLevel?: 1 | 2;
}) {
  const { search, language, page } = catalogueFilters(params);
  const courses = await publicCourses(createPrivilegedSupabaseClient(), search, language, page).catch(() => null);
  return <VStack as="section" aria-labelledby="public-catalogue" gap={4}>
    <Heading id="public-catalogue" level={headingLevel}>Public course catalogue</Heading>
    <CourseSearch key={`${search}:${language}`} path={path} search={search} language={language} />
    {courses === null ? <Text role="status">Lessons are unavailable right now.</Text>
      : courses.items.length ? <List hasDividers>{courses.items.map(course =>
        <ListItem key={`${course.language}/${course.id}`} href={`/learn/${course.language}/${course.id}`}
          label={course.title} description={`${course.topic} · ${course.language === "en" ? "English" : "Burmese"}`} />)}</List>
        : <Text>{search || language || page ? "No matching public lessons." : "There are no public lessons yet."}</Text>}
    <HStack gap={2} wrap="wrap">
      {page > 0 && <Button href={catalogueHref(path, search, language, page - 1)} label="Previous page" />}
      {courses?.more && page < 999 && <Button href={catalogueHref(path, search, language, page + 1)} label="Next page" />}
    </HStack>
  </VStack>;
}
