import { useApp } from "@/src/contexts/AppContext";
import type { AppRoute } from "@/src/types/ielts";

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: "dashboard", label: "Today" },
  { route: "reading", label: "Reading" },
  { route: "vocabulary", label: "Vocabulary" },
  { route: "review", label: "Review" },
  { route: "mistakes", label: "Mistakes" },
];

export function TopNav() {
  const { user, profile, activeRoute, setActiveRoute, signInWithGoogle } = useApp();

  return (
    <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur-sm border-b border-hairline">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => setActiveRoute("dashboard")}
          className="font-display text-xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0"
        >
          Recall IELTS
        </button>

        {/* Zone 2: Concise single-line text links */}
        {user ? (
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => setActiveRoute(item.route)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? "text-ink"
                      : "text-ink-secondary hover:text-ink"
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-[21px] h-[2px] bg-accent"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav
            aria-label="Overview"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-secondary"
          >
            <a href="#method" className="hover:text-ink transition-colors whitespace-nowrap shrink-0">
              Method
            </a>
            <a href="#memory-loop" className="hover:text-ink transition-colors whitespace-nowrap shrink-0">
              Memory Loop
            </a>
            <a href="#reading" className="hover:text-ink transition-colors whitespace-nowrap shrink-0">
              Reading
            </a>
            <a href="#feedback" className="hover:text-ink transition-colors whitespace-nowrap shrink-0">
              Feedback
            </a>
          </nav>
        )}

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => setActiveRoute("account")}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 max-w-[180px] truncate ${
                activeRoute === "account"
                  ? "bg-accent text-white"
                  : "bg-surface border border-hairline text-ink hover:bg-surface-muted"
              }`}
            >
              {profile?.displayName || "Account"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-4 py-2 text-sm font-medium text-white bg-accent hover:bg-accent-hover rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
          )}
        </div>
      </div>

      {/* Compact single-row mobile nav when authenticated */}
      {user && (
        <nav
          aria-label="Mobile"
          className="md:hidden border-t border-hairline bg-paper overflow-x-auto"
        >
          <div className="flex items-center gap-5 px-5 h-10 text-xs font-medium min-w-max">
            {NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => setActiveRoute(item.route)}
                  className={`whitespace-nowrap shrink-0 py-1 ${
                    isActive
                      ? "text-accent font-semibold underline underline-offset-4 decoration-2"
                      : "text-ink-secondary"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
