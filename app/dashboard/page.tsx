"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export default function Dashboard() {
  // -----------------------------
  // PROFILE STATE
  // -----------------------------
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [language, setLanguage] = useState("simple");
  const [notes, setNotes] = useState("");

  // -----------------------------
  // MEMORY STATE
  // -----------------------------
  const [memoryType, setMemoryType] = useState("medication");
  const [memoryContent, setMemoryContent] = useState("");

  // -----------------------------
  // LOAD PROFILE
  // -----------------------------
  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", "main-user")
        .maybeSingle();

      if (data) {
        setName(data.name || "");
        setAge(data.age || "");
        setLanguage(data.language_style || "simple");
        setNotes(data.notes || "");
      }
    };

    load();
  }, []);

  // -----------------------------
  // SAVE PROFILE
  // -----------------------------
  const saveProfile = async () => {
    const { error } = await supabase.from("profiles").upsert({
      id: "main-user",
      name,
      age,
      language_style: language,
      notes,
    });

    if (error) {
      alert("Error saving profile");
      return;
    }

    alert("Profile saved!");
  };

  // -----------------------------
  // ADD MEMORY
  // -----------------------------
  const addMemory = async () => {
    const { error } = await supabase.from("memories").insert({
      user_id: "main-user",
      type: memoryType,
      content: memoryContent,
    });

    if (error) {
      alert("Error saving memory");
      return;
    }

    setMemoryContent("");
    alert("Memory saved!");
  };

  // -----------------------------
  // UI
  // -----------------------------
  return (
    <div style={{ padding: 30, maxWidth: 700, margin: "0 auto" }}>
      <h1>Caregiver Dashboard</h1>

      {/* ---------------- PROFILE ---------------- */}
      <section style={{ marginTop: 30 }}>
        <h2>👤 Profile</h2>

        <input
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ display: "block", margin: "10px 0", width: "100%" }}
        />

        <input
          placeholder="Age"
          value={age}
          onChange={(e) => setAge(e.target.value)}
          style={{ display: "block", margin: "10px 0", width: "100%" }}
        />

        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          style={{ display: "block", margin: "10px 0" }}
        >
          <option value="simple">Very Simple</option>
          <option value="normal">Normal</option>
          <option value="detailed">Detailed</option>
        </select>

        <textarea
          placeholder="Notes (vision, behavior, etc.)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          style={{ width: "100%", height: 80 }}
        />

        <button onClick={saveProfile} style={{ marginTop: 10 }}>
          Save Profile
        </button>
      </section>

      {/* ---------------- MEMORY ---------------- */}
      <section style={{ marginTop: 40 }}>
        <h2>🧠 Add Memory</h2>

        <select
          value={memoryType}
          onChange={(e) => setMemoryType(e.target.value)}
          style={{ display: "block", margin: "10px 0" }}
        >
          <option value="medication">Medication</option>
          <option value="doctor_visit">Doctor Visit</option>
          <option value="instruction">Instruction</option>
          <option value="general">General Note</option>
        </select>

        <textarea
          placeholder="Memory content..."
          value={memoryContent}
          onChange={(e) => setMemoryContent(e.target.value)}
          style={{ width: "100%", height: 100 }}
        />

        <button onClick={addMemory} style={{ marginTop: 10 }}>
          Add Memory
        </button>
      </section>
    </div>
  );
}