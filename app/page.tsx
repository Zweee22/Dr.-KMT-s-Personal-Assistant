import { redirect } from "next/navigation";
import CourseLanguage from "./learn/course-language";
import { catalogueFilters, type CatalogueParams } from "./learn/catalogue-query";
import LearningHome from "./learning-home";
import { PublicCatalogue } from "./learn/public-catalogue";
import { isApprovedCaregiver } from "@/lib/caregiver-approval";
import { resolveExploreAdmin } from "@/lib/explore-admin";
import { signInHref } from "@/lib/session-draft";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function Home({ searchParams }: { searchParams: Promise<CatalogueParams & { next?: string }> }) {
  const params = await searchParams;
  const { next } = params;
  if (typeof next === "string") redirect(signInHref(next));
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  const signedIn = !error && data.user?.is_anonymous === false;
  const [approved, administrator] = signedIn
    ? await Promise.all([isApprovedCaregiver(supabase), resolveExploreAdmin()])
    : [false, null];

  const { search, language } = catalogueFilters(params);
  return <LearningHome languageControl={<CourseLanguage path="/" search={search} language={language} />} signedIn={signedIn} approved={approved} administrator={!!administrator}>
    <PublicCatalogue params={params} path="/" />
  </LearningHome>;
}
