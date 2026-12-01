"use client";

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
  return <>
    <label className="pt-sr" htmlFor={`language-${path}`}>Lesson language</label>
    <select id={`language-${path}`} className="pt-select" value={language || "all"}
      onChange={event => {
        const value = event.target.value;
        router.push(catalogueHref(path, search, value === "en" || value === "my" ? value : ""), { scroll: path !== "/" });
      }}>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </>;
}
