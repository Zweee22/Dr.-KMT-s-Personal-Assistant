import Link from 'next/link';
export default function AdministrationPage(){return <><Link className="cms-back" href="/dashboard">← Caregiver dashboard</Link><h1>Administration</h1><nav className="cms-choices" aria-label="Administration"><Link href="/admin/explore">Explore Lessons</Link><Link href="/admin/users">User Management</Link></nav></>;}
