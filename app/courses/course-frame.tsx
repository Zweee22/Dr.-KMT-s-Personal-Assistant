import { resolveExploreAdmin } from "@/lib/explore-admin";
import CaregiverHeader from "@/app/ui/caregiver-header";
import { PortalPage } from "@/app/ui/portal/kit";

export default async function CourseFrame({ children, narrow = false }: { children: React.ReactNode; narrow?: boolean }) {
  const administrator = await resolveExploreAdmin();
  return <PortalPage narrow={narrow} header={<CaregiverHeader active="courses" administrator={!!administrator} />}>
    {children}
  </PortalPage>;
}
