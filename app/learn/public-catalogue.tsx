import Link from "next/link";
import CourseSearch from "./course-search";
import { publicCourses } from "@/lib/explore-public";
import { createPrivilegedSupabaseClient } from "@/lib/supabase/admin";
import { Empty, Strip } from "@/app/ui/portal/kit";
import { CloudArt, SearchArt, TopicArt, topicSlug } from "@/app/ui/portal/line-art";

import { catalogueFilters, catalogueHref, type CatalogueParams } from "./catalogue-query";

const languageName = (language: string) => language === "en" ? "English" : "Burmese";
const topicName = (topic: string) => topic.replace(/\b\w/g, letter => letter.toUpperCase());

type CatalogueItem = { id: string; language: "en" | "my"; title: string; topic: string; steps: number; author?: string };

export const byAuthor = (name: string, language: "en" | "my") => language === "my" ? `${name} ရေးသားသည်` : `By ${name}`;

/** Snapshot cards for public lessons. Shared with the local preview page. */
export function CatalogueGrid({ items }: { items: CatalogueItem[] }) {
  return <div className="pt-grid">{items.map(course =>
    <Link key={`${course.language}/${course.id}`} href={`/learn/${course.language}/${course.id}`} className="pt-card is-snapshot">
      <div className="pt-pic" data-topic={topicSlug(course.topic)}><TopicArt topic={course.topic} /></div>
      <h3 className="pt-h3" lang={course.language}>{course.title}</h3>
      <p className="pt-meta">{topicName(course.topic)} · {languageName(course.language)} · {course.steps} checkpoints</p>
      {course.author && <p className="pt-meta" lang={course.language}>{byAuthor(course.author, course.language)}</p>}
      <Strip total={course.steps} />
    </Link>)}</div>;
}

export async function PublicCatalogue({ params, path, headingLevel = 2, title = "Public lessons", intro }: {
  params: CatalogueParams;
  path: "/" | "/learn";
  headingLevel?: 1 | 2;
  title?: string;
  intro?: string;
}) {
  const { search, language, page } = catalogueFilters(params);
  const courses = await publicCourses(createPrivilegedSupabaseClient(), search, language, page).catch(() => null);
  const Heading = `h${headingLevel}` as const;
  const filtered = !!(search || language || page);
  return <section className="pt-stack" aria-labelledby="public-catalogue">
    <div className="pt-stack is-tight">
      <Heading id="public-catalogue" className={headingLevel === 1 ? "pt-h1" : "pt-h2"}>{title}</Heading>
      {intro && <p className="pt-text">{intro}</p>}
    </div>
    <CourseSearch key={`${search}:${language}`} path={path} search={search} language={language} />
    {courses === null
      ? <Empty art={<CloudArt />} title="Lessons are unavailable right now" headingLevel={3}>Please try again in a moment.</Empty>
      : courses.items.length
        ? <CatalogueGrid items={courses.items} />
        : filtered
          ? <Empty art={<SearchArt />} title="No matching public lessons" headingLevel={3}
            actions={<Link href={path} className="pt-btn is-soft">Show all lessons</Link>}>Try another word, or choose All languages.</Empty>
          : <p className="pt-meta pt-empty-line">There are no public lessons yet. New lessons will appear here once they are published.</p>}
    {(page > 0 || courses?.more) && <nav className="pt-row" aria-label="Lesson pages">
      {page > 0 && <Link className="pt-btn is-ghost" href={catalogueHref(path, search, language, page - 1)}>Previous page</Link>}
      {courses?.more && page < 999 && <Link className="pt-btn is-soft" href={catalogueHref(path, search, language, page + 1)}>Next page</Link>}
    </nav>}
  </section>;
}
