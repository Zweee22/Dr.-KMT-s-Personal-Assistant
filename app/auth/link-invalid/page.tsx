import Link from "next/link";

export default function LinkInvalidPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <section className="w-full max-w-sm rounded-2xl border bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold">This link could not be completed</h1>
        <p className="mt-4 text-gray-700">
          Email links work once and expire after a while. They also need to be opened in the same browser
          where you started.
        </p>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-gray-700">
          <li>If you were confirming your email, it may already be confirmed. Try logging in.</li>
          <li>If you were resetting your password, request a new link.</li>
        </ul>
        <div className="mt-6 flex flex-col gap-3">
          <Link href="/" className="rounded-lg bg-black p-3 text-center text-white">
            Go to log in
          </Link>
          <Link href="/auth/forgot-password" className="rounded-lg border p-3 text-center">
            Request a new reset link
          </Link>
        </div>
      </section>
    </main>
  );
}
