import { redirect } from "next/navigation";
import Link from "next/link";
import { caregiverDraftSession } from "@/lib/caregiver-drafts-server";
import { validateCmsLesson } from "@/lib/explore-cms";
import { signInHref } from "@/lib/session-draft";
import { Empty, PortalGate } from "@/app/ui/portal/kit";
import { ChevronRight, CloudArt, EmptyAlbumArt, TopicArt, topicSlug } from "@/app/ui/portal/line-art";
import CourseFrame from "./course-frame";
import DraftStart from "./draft-start";

const LIMIT = 24;

type Row = { id: string; title: string; updated_at: string; state: string; draft: unknown; has_shares: boolean };

function status(row: Row) {
  if (row.state === "active") return { label: "Published privately", tone: "" };
  return validateCmsLesson(row.draft).lesson ? { label: "Draft", tone: "is-muted" } : { label: "Needs attention", tone: "is-warn" };
}

export default async function CoursesPage({ searchParams }: { searchParams: Promise<{ section?: string; page?: string }> }) {
  const params = await searchParams;
  if (params.section === "shared") redirect("/dashboard?view=shared");
  const access = await caregiverDraftSession();
  if (!access) return <PortalGate title="Caregiver access" href={signInHref("/courses")}>An approved caregiver account is required.</PortalGate>;
  const page = typeof params.page === "string" && /^\d{1,3}$/.test(params.page) ? Number(params.page) : 0;
  const { data, error } = await access.session.rpc("list_explore_owned_courses", { p_offset: page * LIMIT });
  // Deleting a published course archives it (editions are kept for the study); archived courses stay out of this list.
  const all = (data ?? []) as Row[];
  const rows = all.slice(0, LIMIT).filter(row => row.state !== "archived");
  const date = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
  return <CourseFrame>
    <div className="pt-between">
      <div className="pt-stack is-tight">
        <h1 className="pt-h1">My lessons</h1>
        <p className="pt-lede">Lessons you made or adapted. They stay private until you share them.</p>
      </div>
      {rows.length > 0 && <div className="pt-row"><DraftStart /></div>}
    </div>
    {error ? <Empty art={<CloudArt />} title="We couldn’t load your lessons"
      actions={<Link href="/courses" className="pt-btn is-primary">Try again</Link>}>Your lessons are safe. Check your connection and try again.</Empty>
      : rows.length ? <ul className="pt-list" aria-label="Your lessons">
        {rows.map(row => {
          const { label, tone } = status(row);
          const topic = (row.draft as { topic?: string } | null)?.topic ?? "";
          return <li key={row.id}><Link className="pt-list-item" href={row.state === "draft" ? `/courses/${row.id}` : `/courses/published/${row.id}`}>
            <div className="pt-pic" data-topic={topicSlug(topic)}><TopicArt topic={topic} /></div>
            <div className="pt-stack is-tight">
              <h2 className="pt-h3">{row.title?.trim() || "Untitled lesson"}</h2>
              <div className="pt-row is-tight">
                <span className={`pt-tag ${tone}`}>{label}</span>
                {row.has_shares && <span className="pt-tag">Shared</span>}
                <span className="pt-meta">Last modified {date.format(new Date(row.updated_at))}</span>
              </div>
            </div>
            <ChevronRight className="pt-chevron" />
          </Link></li>;
        })}
      </ul>
        : page ? <Empty art={<EmptyAlbumArt />} title="No more lessons"
          actions={<Link href="/courses" className="pt-btn is-soft">Back to first page</Link>} />
          : <Empty art={<EmptyAlbumArt />} title="No lessons yet"
            actions={<DraftStart />}>Make a lesson for someone you care for, with AI or from scratch. It stays private until you share it.</Empty>}
    {(page > 0 || all.length > LIMIT) && <nav className="pt-row" aria-label="Lesson pages">
      {page > 0 && <Link className="pt-btn is-ghost" href={`/courses?page=${page - 1}`}>Previous page</Link>}
      {all.length > LIMIT && page < 999 && <Link className="pt-btn is-soft" href={`/courses?page=${page + 1}`}>Next page</Link>}
    </nav>}
  </CourseFrame>;
}
