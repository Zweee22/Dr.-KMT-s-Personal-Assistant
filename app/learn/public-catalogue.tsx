import CourseSearch from "./course-search";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { publicCourses } from "@/lib/explore-public";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";

export type CatalogueParams = { q?: string; language?: string; page?: string };

export async function PublicCatalogue({ params = {}, headingLevel = 2 }: {
  params?: CatalogueParams;
  headingLevel?: 1 | 2;
}) {
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const language = params.language === "en" || params.language === "my" ? params.language : "";
  const page = typeof params.page === "string" && /^\d{1,3}$/.test(params.page) ? Number(params.page) : 0;
  const courses = await publicCourses(createPrivilegedSupabaseClient(), search, language, page).catch(() => null);
  const href = (newLanguage: string, newPage = 0) => {
    const query = new URLSearchParams();
    if (search) query.set("q", search);
    if (newLanguage) query.set("language", newLanguage);
    if (newPage) query.set("page", String(newPage));
    return `/learn${query.size ? `?${query}` : ""}`;
  };
  return <VStack as="section" aria-labelledby="public-catalogue" gap={4}>
    <Heading id="public-catalogue" level={headingLevel}>Public course catalogue</Heading>
    <CourseSearch key={`${search}:${language}`} search={search} language={language} />
    <HStack gap={2} wrap="wrap">
      {([["", "All languages"], ["en", "English"], ["my", "Burmese"]] as const).map(([id, label]) =>
        <Button key={label} href={href(id)} variant={language === id ? "primary" : "ghost"} label={label} />)}
    </HStack>
    {courses === null ? <Text role="status">Lessons are unavailable right now.</Text>
      : courses.items.length ? <List hasDividers>{courses.items.map(course =>
        <ListItem key={`${course.language}/${course.id}`} href={`/learn/${course.language}/${course.id}`}
          label={course.title} description={`${course.topic} · ${course.language === "en" ? "English" : "Burmese"}`} />)}</List>
        : <Text>{search || language || page ? "No matching public lessons." : "There are no public lessons yet."}</Text>}
    <HStack gap={2} wrap="wrap">
      {page > 0 && <Button href={href(language, page - 1)} label="Previous page" />}
      {courses?.more && page < 999 && <Button href={href(language, page + 1)} label="Next page" />}
    </HStack>
  </VStack>;
}
