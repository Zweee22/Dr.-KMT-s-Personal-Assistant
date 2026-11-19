import Link from "next/link";
import AuthShell from "@/app/ui/auth-shell";
import Icon from "@/app/ui/icons";

export default function LinkInvalidPage() {
  return (
    <AuthShell>
      <span className="cc-avatar" data-tone="warn"><Icon name="link" /></span>
      <h1 className="mt-4">This link could not be completed</h1>
      <p className="mt-3 text-muted">
        Email links work once and expire after a while. They also need to be opened in the same browser
        where you started.
      </p>
      <ul className="mt-4 grid gap-3">
        <li className="cc-panel flex gap-3"><Icon name="checkCircle" size={20} className="mt-0.5 shrink-0 text-primary" />If you were confirming your email, it may already be confirmed. Try logging in.</li>
        <li className="cc-panel flex gap-3"><Icon name="key" size={20} className="mt-0.5 shrink-0 text-primary" />If you were resetting your password, request a new link.</li>
      </ul>
      <div className="mt-6 flex flex-col gap-3">
        <Link href="/" className="cc-btn cc-btn-primary cc-btn-block">
          Go to log in
        </Link>
        <Link href="/auth/forgot-password" className="cc-btn cc-btn-block">
          Request a new reset link
        </Link>
      </div>
    </AuthShell>
  );
}
