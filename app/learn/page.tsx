import Link from "next/link";
import { PortalPage, PublicHeader } from "@/app/ui/portal/kit";
import { ArrowLeft } from "@/app/ui/portal/line-art";
import { PublicCatalogue } from "./public-catalogue";
import { type CatalogueParams } from "./catalogue-query";

export const dynamic = "force-dynamic";

export default async function LearnPage({ searchParams }: {
  searchParams: Promise<CatalogueParams>;
}) {
  const params = await searchParams;
  return <PortalPage header={<PublicHeader />}>
    <div className="pt-stack">
      <Link href="/" className="pt-back"><ArrowLeft />Home</Link>
      <PublicCatalogue params={params} path="/learn" headingLevel={1} />
    </div>
  </PortalPage>;
}
