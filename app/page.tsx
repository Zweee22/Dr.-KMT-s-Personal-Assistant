import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="text-5xl font-bold">Survival Toolkit</h1>

      <p className="mt-4 text-xl">
        Welcome, Dr. KMT.
      </p>

      <p className="mt-2 text-gray-600">
        I am your family's digital companion.
      </p>

      <input
        type="password"
        placeholder="Enter Password"
        className="mt-8 w-80 rounded-lg border p-3"
      />

      <Link
  href="/assistant"
  className="mt-4 w-80 rounded-lg bg-black p-3 text-center text-white"
>
  Continue
</Link>
    </main>
  );
}
