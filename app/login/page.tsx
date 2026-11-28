import AccountForm from "./account-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const { mode } = await searchParams;
  return <AccountForm key={mode === "signup" ? "signup" : "login"} initialMode={mode === "signup" ? "signup" : "login"} />;
}
