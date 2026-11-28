"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

export default function CourseSearch({ search, language }: { search: string; language: string }) {
  const [value, setValue] = useState(search);
  const router = useRouter();
  return <form onSubmit={event => {
    event.preventDefault();
    const query = new URLSearchParams();
    if (value.trim()) query.set("q", value.trim().slice(0, 120));
    if (language) query.set("language", language);
    router.push(`/learn${query.size ? `?${query}` : ""}`);
  }}>
    <VStack gap={2}>
      <TextInput label="Search by title or topic" type="search" value={value} onChange={setValue} />
      <Button type="submit" label="Search" />
    </VStack>
  </form>;
}
