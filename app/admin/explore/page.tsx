import Link from 'next/link';
export default function ExploreAdminPage() {
 return <><Link className="cms-back" href="/admin">← Administration</Link><h1>Explore lessons</h1><nav className="cms-choices" aria-label="Lesson management">
 <Link href="/admin/explore/create">Create Lessons</Link>
 <Link href="/admin/explore/edit">Edit Lessons</Link>
 <Link href="/admin/explore/drafts">Review Drafts</Link>
 </nav></>;
}
