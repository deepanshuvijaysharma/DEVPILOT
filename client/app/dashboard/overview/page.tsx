"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";
const OLLAMA_BASE = "http://localhost:11434";

interface RepoItem {
  id: string;
  githubRepoId: number;
  owner: string;
  name: string;
  fullName: string;
  isPrivate: boolean;
  defaultBranch?: string;
  language?: string;
  htmlUrl?: string;
  description?: string;
  indexStatus?: string;
  indexedAt?: string | null;
  chunkCount: number;
  filesTotal: number;
  filesProcessed: number;
  errorMessage?: string | null;
}

function getStatus(repo: RepoItem): string {
  return (repo.indexStatus || "UNKNOWN").toUpperCase();
}

function getChunks(repo: RepoItem): number {
  return repo.chunkCount ?? 0;
}

function getRepoLabel(repo: RepoItem): string {
  return repo.fullName || repo.name || repo.id;
}

function StatusBadge({ status }: { status: string }) {
  const styles =
    status === "READY" || status === "INDEXED"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
      : status === "INDEXING" || status === "PENDING"
        ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800"
        : status === "FAILED"
          ? "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-800"
          : "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === "READY" || status === "INDEXED"
            ? "bg-emerald-500"
            : status === "INDEXING" || status === "PENDING"
              ? "animate-pulse bg-amber-500"
              : status === "FAILED"
                ? "bg-red-500"
                : "bg-zinc-400"
        }`}
      />
      {status}
    </span>
  );
}

export default function OverviewPage() {
  useEffect(() => {
    document.title = "Overview - DevPilot";
  }, []);
  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [ollamaOnline, setOllamaOnline] = useState<boolean | null>(null);

  const loadRepos = useCallback(async (refresh = false) => {
    try {
      if (refresh) setSyncing(true);
      else setLoading(true);
      setError(null);

      const res = await fetch(`${API_BASE}/api/repos?refresh=${refresh}`, {
        credentials: "include",
      });

      if (!res.ok) {
        throw new Error(`Backend returned ${res.status}`);
      }

      const data = await res.json();
      setRepos(Array.isArray(data) ? data : []);
      setBackendOnline(true);
    } catch (err) {
      setBackendOnline(false);
      setError(
        err instanceof Error ? err.message : "Could not reach backend API",
      );
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  }, []);

  const checkOllama = useCallback(async () => {
    try {
      const res = await fetch(`${OLLAMA_BASE}/api/tags`);
      setOllamaOnline(res.ok);
    } catch {
      setOllamaOnline(false);
    }
  }, []);

  useEffect(() => {
    loadRepos(false);
    checkOllama();
  }, [loadRepos, checkOllama]);

  async function retryIndex(id: string) {
    try {
      await fetch(`${API_BASE}/api/repos/${id}/index`, {
        method: "POST",
        credentials: "include",
      });
      await loadRepos(false);
    } catch {
      setError("Failed to trigger indexing.");
    }
  }

  const readyCount = repos.filter((r) =>
    ["READY", "INDEXED"].includes(getStatus(r)),
  ).length;
  const indexingCount = repos.filter((r) =>
    ["INDEXING", "PENDING"].includes(getStatus(r)),
  ).length;
  const failedCount = repos.filter((r) => getStatus(r) === "FAILED").length;
  const totalChunks = repos.reduce((sum, r) => sum + getChunks(r), 0);

  return (
    <main className="mx-auto max-w-5xl px-6 py-8">
      {/* Header */}
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Overview
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Live snapshot of your DevPilot repositories and local AI stack.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            Home
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
          >
            Repositories
          </Link>
          <button
            onClick={() => loadRepos(true)}
            disabled={syncing}
            className="inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            {syncing ? "Syncing..." : "Sync Repositories"}
          </button>
        </div>
      </header>

      {/* Health Strip */}
      <div className="mb-6 flex flex-wrap items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          <span
            className={`h-2 w-2 rounded-full ${
              backendOnline === null
                ? "bg-zinc-400"
                : backendOnline
                  ? "bg-emerald-500"
                  : "bg-red-500"
            }`}
          />
          Backend API (
          {backendOnline === null
            ? "Checking"
            : backendOnline
              ? "Online"
              : "Offline"}
          )
        </span>
        <span className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          <span
            className={`h-2 w-2 rounded-full ${
              ollamaOnline === null
                ? "bg-zinc-400"
                : ollamaOnline
                  ? "bg-emerald-500"
                  : "bg-red-500"
            }`}
          />
          Ollama (
          {ollamaOnline === null
            ? "Checking"
            : ollamaOnline
              ? "Online"
              : "Offline"}
          )
        </span>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mb-6 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <span>Can&apos;t load repositories: {error}</span>
          <button
            onClick={() => loadRepos(false)}
            className="font-medium underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Connected Repos
          </p>
          {loading ? (
            <div className="mt-2 h-7 w-16 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          ) : (
            <p className="mt-2 text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              {repos.length}
            </p>
          )}
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {readyCount} ready · {indexingCount} indexing · {failedCount} failed
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Indexed Chunks
          </p>
          {loading ? (
            <div className="mt-2 h-7 w-20 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          ) : (
            <p className="mt-2 text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
              {totalChunks.toLocaleString()}
            </p>
          )}
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Stored in PGVector (768-dim)
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Embedding Model
          </p>
          <p className="mt-2 inline-block rounded-md bg-zinc-100 px-2 py-1 font-mono text-sm font-medium text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
            nomic-embed-text
          </p>
          <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            Local via Ollama
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Chat Model
          </p>
          <p className="mt-2 inline-block rounded-md bg-zinc-100 px-2 py-1 font-mono text-sm font-medium text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
            llama3.2:3b
          </p>
          <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            Local via Ollama
          </p>
        </div>
      </section>

      {/* Recent Repositories */}
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Recent Repositories
          </h2>
          <Link
            href="/dashboard"
            className="text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            View all →
          </Link>
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
          {loading ? (
            <div className="space-y-3 p-5">
              <div className="h-5 w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
              <div className="h-5 w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
              <div className="h-5 w-3/4 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
            </div>
          ) : repos.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                No repositories synced yet.
              </p>
              <button
                onClick={() => loadRepos(true)}
                className="mt-3 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
              >
                Sync from GitHub
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-900">
              {repos.slice(0, 5).map((repo) => {
                const status = getStatus(repo);
                return (
                  <li
                    key={repo.id}
                    className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {getRepoLabel(repo)}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {repo.filesProcessed}/{repo.filesTotal} files ·{" "}
                        {getChunks(repo)} chunks indexed
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <StatusBadge status={status} />
                      {status === "FAILED" ? (
                        <button
                          onClick={() => retryIndex(repo.id)}
                          className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
                        >
                          Retry
                        </button>
                      ) : (
                        <Link
                          href={`/chat/${repo.id}`}
                          className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
                        >
                          Open chat
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Quick Actions */}
      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Link
            href="/dashboard"
            className="group flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-400 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
          >
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Manage Repositories
              </h3>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                View indexing status, retry failed repos, or open chat.
              </p>
            </div>
            <span className="text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-zinc-700 dark:group-hover:text-zinc-200">
              →
            </span>
          </Link>

          <Link
            href="/dashboard/settings"
            className="group flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-5 transition hover:border-zinc-400 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
          >
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Local AI Settings
              </h3>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Check Ollama connection, models, and backend API URL.
              </p>
            </div>
            <span className="text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-zinc-700 dark:group-hover:text-zinc-200">
              →
            </span>
          </Link>
        </div>
      </section>
    </main>
  );
}
