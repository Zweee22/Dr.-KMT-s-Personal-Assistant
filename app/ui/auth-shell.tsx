import CompanionLogo from "@/app/companion-logo";
import Icon from "@/app/ui/icons";

/**
 * Shared frame for caregiver sign-in pages: a calm teal welcome panel on wide screens,
 * a compact brand line on phones, and one centred white card for the task.
 */
export default function AuthShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className="cc-auth">
      <aside className="cc-auth-brand" aria-label="About Care Companion">
        <span className="cc-auth-mark"><CompanionLogo /></span>
        <p className="cc-auth-name">Care Companion</p>
        <p className="cc-auth-lead">Help the people you care for learn everyday digital skills, calmly and at their own pace.</p>
        <ul className="cc-auth-points">
          <li><Icon name="book" /> Step-by-step lessons in large, clear text</li>
          <li><Icon name="message" /> Questions come straight to you</li>
          <li><Icon name="users" /> You set up and look after each profile</li>
        </ul>
      </aside>
      <div className="cc-auth-main">
        <p className="cc-auth-mobile-brand"><CompanionLogo /> Care Companion</p>
        <section className={`cc-card cc-auth-card cc-page${wide ? " cc-auth-card-wide" : ""}`}>{children}</section>
      </div>
    </main>
  );
}
