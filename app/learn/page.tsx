import { Button } from "@astryxdesign/core/Button";
import { VStack } from "@astryxdesign/core/VStack";
import EntryPage from "@/app/ui/entry-page";
import { PublicCatalogue } from "./public-catalogue";
import CourseLanguage from "./course-language";
import { catalogueFilters, type CatalogueParams } from "./catalogue-query";

export const dynamic = "force-dynamic";

export default async function LearnPage({ searchParams }: {
  searchParams: Promise<CatalogueParams>;
}) {
  const params = await searchParams;
  const { search, language } = catalogueFilters(params);
  return <EntryPage large><VStack gap={4}>
    <Button href="/" variant="ghost" label="Home" />
    <CourseLanguage path="/learn" search={search} language={language} />
    <PublicCatalogue params={params} path="/learn" headingLevel={1} />
  </VStack></EntryPage>;
}
