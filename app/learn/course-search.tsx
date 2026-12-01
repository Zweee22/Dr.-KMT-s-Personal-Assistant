"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import CourseLanguage from "./course-language";

import { catalogueHref } from "./catalogue-query";

/** One rounded search bar: words, language, Search. The language choice applies at once. */
export default function CourseSearch({ path, search, language }: { path: "/" | "/learn"; search: string; language: string }) {
  const [value, setValue] = useState(search);
  const router = useRouter();
  return <form role="search" className="pt-search" onSubmit={event => {
    event.preventDefault();
    router.push(catalogueHref(path, value.trim().slice(0, 120), language), { scroll: path !== "/" });
  }}>
    <label className="pt-sr" htmlFor={`search-${path}`}>Search by title or topic</label>
    <input id={`search-${path}`} className="pt-input" type="search" value={value} maxLength={120}
      placeholder="Search lessons: Maps, Translate, Grab…" onChange={event => setValue(event.target.value)} />
    <CourseLanguage path={path} search={value.trim().slice(0, 120)} language={language} />
    <button type="submit" className="pt-btn is-primary">Search</button>
  </form>;
}
