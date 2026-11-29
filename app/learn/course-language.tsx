"use client";

import { Selector } from "@astryxdesign/core/Selector";
import { useRouter } from "next/navigation";
import { catalogueHref } from "./catalogue-query";

const options = [
  { value: "all", label: "All languages" },
  { value: "en", label: "English" },
  { value: "my", label: "Burmese" },
];

export default function CourseLanguage({ path, search, language }: {
  path: "/" | "/learn";
  search: string;
  language: string;
}) {
  const router = useRouter();
  return <Selector label="Lesson language" options={options} value={language || "all"}
    onChange={value => router.push(catalogueHref(path, search, value === "en" || value === "my" ? value : ""), { scroll: path !== "/" })} />;
}
