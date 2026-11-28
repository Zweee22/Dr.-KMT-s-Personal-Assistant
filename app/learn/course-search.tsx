"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

import { catalogueHref } from "./catalogue-query";

export default function CourseSearch({ path, search, language }: { path: "/" | "/learn"; search: string; language: string }) {
  const [value, setValue] = useState(search);
  const router = useRouter();
  return <form onSubmit={event => {
    event.preventDefault();
    router.push(catalogueHref(path, value.trim().slice(0, 120), language), { scroll: path !== "/" });
  }}>
    <VStack gap={2}>
      <TextInput label="Search by title or topic" type="search" value={value} onChange={setValue} />
      <Button type="submit" label="Search" />
    </VStack>
  </form>;
}
