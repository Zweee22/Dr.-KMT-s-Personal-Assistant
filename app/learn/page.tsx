import { Button } from "@astryxdesign/core/Button";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";
import { PublicCatalogue, type CatalogueParams } from "./public-catalogue";

export const dynamic = "force-dynamic";

export default async function LearnPage({ searchParams }: {
  searchParams: Promise<CatalogueParams>;
}) {
  return <EntryPage large><VStack gap={4}>
    <Button href="/" variant="ghost" label="Home" />
    <PublicCatalogue params={await searchParams} headingLevel={1} />
  </VStack></EntryPage>;
}
