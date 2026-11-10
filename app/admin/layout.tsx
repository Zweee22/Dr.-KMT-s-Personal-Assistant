import Link from 'next/link';
import { resolveExploreAdmin } from '@/lib/explore-admin';
import '@/app/assistant/parent-chat.css';
import './explore/lesson-cms.css';
export default async function AdministrationLayout({children}:{children:React.ReactNode}) {
 const admin=await resolveExploreAdmin();
 return <div className="administration-shell light-app-shell"><main className="lesson-cms">{admin ? children : <><h1>Administrator access required</h1><p>Sign in with an account approved to manage Care Companion.</p><Link href="/">Return to sign in</Link></>}</main></div>;
}
