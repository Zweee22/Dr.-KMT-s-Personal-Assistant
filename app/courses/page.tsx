import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { HStack } from "@astryxdesign/core/HStack";
import CourseLibrarySection from "@/app/dashboard/course-library-section";
import { caregiverDraftSession } from "@/lib/caregiver-drafts-server";
import { validateCmsLesson } from "@/lib/explore-cms";
import { signInHref } from "@/lib/session-draft";
import EntryPage from "@/app/ui/entry-page";
import { VStack } from "@astryxdesign/core/VStack";
import CourseFrame from "./course-frame";
import DraftStart from "./draft-start";
import { Button } from "@astryxdesign/core/Button";

const LIMIT = 24;

export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ section?: string; page?: string }> }) {
  const params = await searchParams;
  const shared = params.section === "shared";
  const access = await caregiverDraftSession();
  if (!access) return <EntryPage><VStack gap={3}>
    <Heading level={1}>Caregiver access</Heading>
    <Text>An approved caregiver account is required.</Text>
    <Button href={signInHref(shared ? "/courses?section=shared" : "/courses")} label="Sign in" />
  </VStack></EntryPage>;
  const page = typeof params.page === "string" && /^\d{1,3}$/.test(params.page) ? Number(params.page) : 0;
  const { data, error } = await access.session.rpc("list_explore_owned_courses", { p_offset: page * LIMIT });
  const rows = (data ?? []) as { id: string; title: string; updated_at: string; state: string; draft: unknown; has_shares: boolean }[];
  if (shared) return <CourseFrame section="shared">
    <CourseLibrarySection sharedOnly />
    <Heading level={2}>Private courses</Heading>
    {error ? <Text role="alert">Could not load private courses.</Text> : <List hasDividers>
      {rows.slice(0, LIMIT).filter(row => row.has_shares).map(row =>
        <ListItem key={row.id} href={`/courses/published/${row.id}`} label={row.title} />)}
    </List>}
    {rows.length > LIMIT && <Button href="/courses" label="See all in My courses" />}
  </CourseFrame>;
  return <CourseFrame section="mine">
    <Heading level={1}>My courses</Heading>
    <HStack gap={2}><DraftStart /></HStack>
    {error ? <Text role="alert">Could not load your drafts.</Text> : rows.length ? <List hasDividers>
      {rows.slice(0, LIMIT).map(row => <ListItem key={row.id}
        href={row.state === "draft" ? `/courses/${row.id}` : `/courses/published/${row.id}`}
        label={row.title?.trim() || "Untitled lesson"}
        description={`${row.state === "archived" ? "Archived" : row.state === "active" ? "Published privately"
          : validateCmsLesson(row.draft).lesson ? "Draft" : "Needs attention"} · Last modified ${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(row.updated_at))}`} />)}
    </List> : <Text>{page ? "No more drafts." : "You haven’t created any drafts yet."}</Text>}
    <HStack gap={2}>
      {page > 0 && <Button href={`/courses?page=${page - 1}`} label="Previous page" />}
      {rows.length > LIMIT && page < 999 && <Button href={`/courses?page=${page + 1}`} label="Next page" />}
    </HStack>
  </CourseFrame>;
}
