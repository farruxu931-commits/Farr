import { X } from "lucide-react";
import { AppProvider, useApp } from "@/src/contexts/AppContext";
import { ErrorBoundary } from "@/src/components/ErrorBoundary";
import { TopNav } from "@/src/components/TopNav";
import { LandingView } from "@/src/components/LandingView";
import { DashboardView } from "@/src/components/DashboardView";
import { ReadingView } from "@/src/components/ReadingView";
import { VocabularyView } from "@/src/components/VocabularyView";
import { ReviewView } from "@/src/components/ReviewView";
import { MistakesView } from "@/src/components/MistakesView";
import { AccountView } from "@/src/components/AccountView";

function AppShell() {
  const { user, authReady, activeRoute, dataError, refreshAll, toast, clearToast } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <TopNav />

      {dataError && (
        <div className="max-w-[1200px] w-full mx-auto px-5 sm:px-8 pt-6">
          <div className="rounded-xl border border-crimson-signal/30 bg-crimson-soft p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-crimson-signal break-words max-w-3xl">
              {dataError}
            </p>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="px-3 py-1.5 text-xs font-medium bg-surface border border-hairline rounded-lg text-ink hover:bg-surface-muted whitespace-nowrap"
            >
              Retry sync
            </button>
          </div>
        </div>
      )}

      <div className="flex-1">
        {!authReady ? (
          <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-20">
            <div className="h-8 w-48 bg-surface-muted rounded animate-pulse mb-4" />
            <div className="h-4 w-80 bg-surface-muted rounded animate-pulse" />
          </main>
        ) : !user ? (
          <LandingView />
        ) : activeRoute === "dashboard" ? (
          <DashboardView />
        ) : activeRoute === "reading" ? (
          <ReadingView />
        ) : activeRoute === "vocabulary" ? (
          <VocabularyView />
        ) : activeRoute === "review" ? (
          <ReviewView />
        ) : activeRoute === "mistakes" ? (
          <MistakesView />
        ) : (
          <AccountView />
        )}
      </div>

      <footer className="border-t border-hairline bg-paper">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink-muted">
          <span className="font-display text-sm text-ink">Recall IELTS</span>
          <span>Adaptive IELTS memory coach · Connected reading, vocabulary &amp; feedback</span>
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-surface border border-hairline shadow-lg rounded-xl px-4 py-3 flex items-start gap-3"
        >
          <p
            className={`text-sm leading-snug ${
              toast.tone === "error"
                ? "text-crimson-signal"
                : toast.tone === "success"
                ? "text-accent font-medium"
                : "text-ink"
            }`}
          >
            {toast.message}
          </p>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={clearToast}
            className="text-ink-muted hover:text-ink shrink-0 mt-0.5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
