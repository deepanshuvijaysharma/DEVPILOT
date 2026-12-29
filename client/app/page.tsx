"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ModeToggle } from "@/components/ui/mode-toggle";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

const GITHUB_LOGIN_URL = `${API_BASE}/oauth2/authorization/github`;

interface RepoItem {
  id: string;
  fullName: string;
  indexStatus?: string;
  chunkCount: number;
  filesTotal: number;
  filesProcessed: number;
}

const FEATURES = [
  {
    title: "Local Code Indexing",
    description:
      "Sync your GitHub repositories and split source files into semantic chunks stored in PostgreSQL + PGVector.",
  },
  {
    title: "Private Embeddings",
    description:
      "Generate 768-dimension embeddings locally with Ollama (nomic-embed-text) so your code stays on your machine.",
  },
  {
    title: "Context-Aware Chat",
    description:
      "Ask architecture, debugging, or implementation questions powered by llama3.2:3b over your real codebase.",
  },
];

function StatusBadge({ status }: { status?: string }) {
  const normalized = (status || "UNKNOWN").toUpperCase();
  const styles =
    normalized === "READY" || normalized === "INDEXED"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
      : normalized === "INDEXING" || normalized === "PENDING"
        ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800"
        : normalized === "FAILED"
          ? "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-800"
          : "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}
    >
      {normalized}
    </span>
  );
}

export default function Home() {
  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [authState, setAuthState] = useState<
    "checking" | "authenticated" | "guest"
  >("checking");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    document.title = "Home - DevPilot";
  }, []);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const res = await fetch(`${API_BASE}/api/repos?refresh=false`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!active) return;

        if (res.ok) {
          const data = await res.json();
          setRepos(Array.isArray(data) ? data : []);
          setAuthState("authenticated");
        } else {
          setAuthState("guest");
        }
      } catch {
        if (active) setAuthState("guest");
      }
    }
    checkSession();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
        cache: "no-store",
      });

      if (!res.ok && res.status !== 204) {
        console.error("Logout failed:", res.status);
        setLoggingOut(false);
        return;
      }

      setRepos([]);
      setAuthState("guest");
      window.location.href = "/";
    } catch (err) {
      console.error("Logout request error:", err);
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Top Navbar */}
      <header className="border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            DevPilot
          </Link>

          <nav className="flex items-center gap-3 text-sm">
            {authState === "authenticated" ? (
              <>
                <Link
                  href="/dashboard/overview"
                  className="text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  Overview
                </Link>
                <Link
                  href="/dashboard/settings"
                  className="text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  Settings
                </Link>
                <Link
                  href="/dashboard"
                  className="rounded-lg bg-zinc-900 px-3.5 py-1.5 font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
                >
                  Dashboard
                </Link>
                <button
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="rounded-lg border border-zinc-300 px-3.5 py-1.5 font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  {loggingOut ? "Logging out..." : "Log out"}
                </button>
              </>
            ) : (
              <a
                href={GITHUB_LOGIN_URL}
                className="rounded-lg bg-zinc-900 px-3.5 py-1.5 font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                Log in
              </a>
            )}
            <ModeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-16">
        {/* Hero */}
        <section className="max-w-2xl">
          <span className="inline-flex items-center rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
            Local-first AI codebase assistant
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
            Index your GitHub repos and chat with your code locally.
          </h1>
          <p className="mt-4 text-base text-zinc-600 dark:text-zinc-400">
            DevPilot connects to your GitHub account, embeds your repositories
            into PostgreSQL + PGVector using Ollama, and lets you ask questions
            about your codebase privately.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {authState === "authenticated" ? (
              <>
                <Link
                  href="/dashboard"
                  className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
                >
                  Open Repositories
                </Link>
                <Link
                  href="/dashboard/overview"
                  className="rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  View Overview
                </Link>
              </>
            ) : (
              <>
                <a
                  href={GITHUB_LOGIN_URL}
                  className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
                >
                  Continue with GitHub
                </a>
                <a
                  href="#features"
                  className="rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  How it works
                </a>
              </>
            )}
          </div>
        </section>

        {/* Auth-aware section */}
        <section className="mt-14">
          {authState === "checking" && (
            <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div className="h-5 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
              <div className="mt-3 h-4 w-72 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800/60" />
            </div>
          )}

          {authState === "authenticated" && (
            <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/40">
              <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 dark:border-zinc-800">
                <div>
                  <h2 className="text-sm font-semibold">Your Repositories</h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {repos.length} connected repositor
                    {repos.length === 1 ? "y" : "ies"}
                  </p>
                </div>
                <Link
                  href="/dashboard"
                  className="text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  Manage all →
                </Link>
              </div>

              {repos.length === 0 ? (
                <div className="p-6 text-sm text-zinc-500 dark:text-zinc-400">
                  No repositories synced yet.{" "}
                  <Link
                    href="/dashboard"
                    className="font-medium text-zinc-900 underline dark:text-zinc-100"
                  >
                    Go to Dashboard
                  </Link>{" "}
                  to sync from GitHub.
                </div>
              ) : (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {repos.slice(0, 6).map((repo) => (
                    <li
                      key={repo.id}
                      className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {repo.fullName}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {repo.filesProcessed}/{repo.filesTotal} files ·{" "}
                          {repo.chunkCount} chunks indexed
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={repo.indexStatus} />
                        <Link
                          href={`/chat/${repo.id}`}
                          className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          Open chat
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {authState === "guest" && (
            <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900/40">
              <h2 className="text-base font-semibold">
                Sign in to access your repositories
              </h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Connect your GitHub account to sync repositories, index your
                code locally, and start chatting with DevPilot.
              </p>
              <a
                href={GITHUB_LOGIN_URL}
                className="mt-4 inline-flex items-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
              >
                Log in with GitHub
              </a>
            </div>
          )}
        </section>

        {/* Features */}
        <section id="features" className="mt-16">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            What DevPilot can do
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/40"
              >
                <h3 className="text-sm font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
