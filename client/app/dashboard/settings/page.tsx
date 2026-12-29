"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

const STORAGE_KEY = "devpilot_settings";

const DEFAULTS = {
  backendUrl: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080",
  ollamaUrl: "http://localhost:11434",
  embedModel: "nomic-embed-text",
  chatModel: "llama3.2:3b",
};

type SettingsState = typeof DEFAULTS;
type ConnectionStatus = "idle" | "checking" | "online" | "offline";

function StatusPill({
  status,
  label,
}: {
  status: ConnectionStatus;
  label: string;
}) {
  const styles =
    status === "online"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
      : status === "offline"
        ? "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-800"
        : status === "checking"
          ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800"
          : "bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === "online"
            ? "bg-emerald-500"
            : status === "offline"
              ? "bg-red-500"
              : status === "checking"
                ? "animate-pulse bg-amber-500"
                : "bg-zinc-400"
        }`}
      />
      {label}
    </span>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsState>(DEFAULTS);
  const [savedSnapshot, setSavedSnapshot] = useState<SettingsState>(DEFAULTS);
  const [installedModels, setInstalledModels] = useState<string[]>([]);
  const [backendStatus, setBackendStatus] = useState<ConnectionStatus>("idle");
  const [ollamaStatus, setOllamaStatus] = useState<ConnectionStatus>("idle");
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const [ollamaMessage, setOllamaMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isDirty =
    settings.backendUrl !== savedSnapshot.backendUrl ||
    settings.ollamaUrl !== savedSnapshot.ollamaUrl ||
    settings.embedModel !== savedSnapshot.embedModel ||
    settings.chatModel !== savedSnapshot.chatModel;

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2500);
  };

  const testBackend = useCallback(async (url: string) => {
    setBackendStatus("checking");
    setBackendMessage(null);
    const cleanUrl = url.replace(/\/+$/, "");
    try {
      const start = performance.now();
      const res = await fetch(`${cleanUrl}/api/repos?refresh=false`, {
        credentials: "include",
      });
      const ms = Math.round(performance.now() - start);
      if (res.ok) {
        setBackendStatus("online");
        setBackendMessage(`Connected (${ms} ms)`);
      } else {
        setBackendStatus("offline");
        setBackendMessage(`HTTP ${res.status} — check auth/CORS`);
      }
    } catch {
      setBackendStatus("offline");
      setBackendMessage("Unreachable — is Spring Boot running?");
    }
  }, []);

  const testOllama = useCallback(async (url: string) => {
    setOllamaStatus("checking");
    setOllamaMessage(null);
    const cleanUrl = url.replace(/\/+$/, "");
    try {
      const start = performance.now();
      const res = await fetch(`${cleanUrl}/api/tags`);
      const ms = Math.round(performance.now() - start);
      if (!res.ok) {
        setOllamaStatus("offline");
        setOllamaMessage(`HTTP ${res.status}`);
        return;
      }
      const data = await res.json();
      const models: string[] = Array.isArray(data?.models)
        ? data.models
            .map((m: { name?: string }) => m.name || "")
            .filter(Boolean)
        : [];
      setInstalledModels(models);
      setOllamaStatus("online");
      setOllamaMessage(
        `Connected (${ms} ms) · ${models.length} model${models.length === 1 ? "" : "s"} found`,
      );
    } catch {
      setOllamaStatus("offline");
      setOllamaMessage("Unreachable — is Ollama running?");
    }
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = { ...DEFAULTS, ...JSON.parse(raw) };
        setSettings(parsed);
        setSavedSnapshot(parsed);
        testBackend(parsed.backendUrl);
        testOllama(parsed.ollamaUrl);
        return;
      }
    } catch {
      // ignore malformed localStorage
    }
    testBackend(DEFAULTS.backendUrl);
    testOllama(DEFAULTS.ollamaUrl);
  }, [testBackend, testOllama]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned: SettingsState = {
      backendUrl: settings.backendUrl.trim().replace(/\/+$/, ""),
      ollamaUrl: settings.ollamaUrl.trim().replace(/\/+$/, ""),
      embedModel: settings.embedModel.trim(),
      chatModel: settings.chatModel.trim(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    setSettings(cleaned);
    setSavedSnapshot(cleaned);
    showToast("Settings saved locally.");
  }

  function handleReset() {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(DEFAULTS);
    setSavedSnapshot(DEFAULTS);
    showToast("Reset to default local configuration.");
  }

  function clearLocalData() {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(DEFAULTS);
    setSavedSnapshot(DEFAULTS);
    showToast("Local DevPilot preferences cleared.");
  }
  useEffect(() => {
    document.title = "Settings - DevPilot";
  }, []);
  return (
    <main className="mx-auto max-w-4xl px-6 py-8">
      {/* Header */}
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Settings
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Manage your local Spring Boot API, Ollama runtime, and model
            defaults.
          </p>
        </div>

        <Link
          href="/dashboard/overview"
          className="inline-flex items-center justify-center rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-900"
        >
          ← Back to Overview
        </Link>
      </header>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Card 1: Service Endpoints */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Service Endpoints
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Used for health checks and local workspace requests.
            </p>
          </div>

          <div className="space-y-5">
            {/* Backend URL */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="backendUrl"
                  className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Backend API URL
                </label>
                <StatusPill
                  status={backendStatus}
                  label={
                    backendStatus === "online"
                      ? "Online"
                      : backendStatus === "offline"
                        ? "Offline"
                        : backendStatus === "checking"
                          ? "Checking..."
                          : "Idle"
                  }
                />
              </div>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="backendUrl"
                  type="url"
                  required
                  value={settings.backendUrl}
                  onChange={(e) =>
                    setSettings({ ...settings, backendUrl: e.target.value })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => testBackend(settings.backendUrl)}
                  className="shrink-0 rounded-lg border border-zinc-300 px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  Test
                </button>
              </div>
              {backendMessage && (
                <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {backendMessage}
                </p>
              )}
            </div>

            {/* Ollama URL */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="ollamaUrl"
                  className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Ollama Base URL
                </label>
                <StatusPill
                  status={ollamaStatus}
                  label={
                    ollamaStatus === "online"
                      ? "Online"
                      : ollamaStatus === "offline"
                        ? "Offline"
                        : ollamaStatus === "checking"
                          ? "Checking..."
                          : "Idle"
                  }
                />
              </div>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="ollamaUrl"
                  type="url"
                  required
                  value={settings.ollamaUrl}
                  onChange={(e) =>
                    setSettings({ ...settings, ollamaUrl: e.target.value })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => testOllama(settings.ollamaUrl)}
                  className="shrink-0 rounded-lg border border-zinc-300 px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900"
                >
                  Test
                </button>
              </div>
              {ollamaMessage && (
                <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {ollamaMessage}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Card 2: AI Models */}
        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-950">
          <div className="mb-5">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              AI Models
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Saved locally for reference. Ensure these match your Spring Boot{" "}
              <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[11px] dark:bg-zinc-900">
                application-local.properties
              </code>
              .
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="embedModel"
                className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
              >
                Embedding Model
              </label>
              <input
                id="embedModel"
                type="text"
                list="ollama-models"
                value={settings.embedModel}
                onChange={(e) =>
                  setSettings({ ...settings, embedModel: e.target.value })
                }
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:text-zinc-100"
              />
              <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                PGVector expects 768-dim vectors for{" "}
                <span className="font-mono">nomic-embed-text</span>.
              </p>
            </div>

            <div>
              <label
                htmlFor="chatModel"
                className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
              >
                Chat Model
              </label>
              <input
                id="chatModel"
                type="text"
                list="ollama-models"
                value={settings.chatModel}
                onChange={(e) =>
                  setSettings({ ...settings, chatModel: e.target.value })
                }
                className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:text-zinc-100"
              />
              <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                Used when answering questions over indexed repositories.
              </p>
            </div>
          </div>

          <datalist id="ollama-models">
            {installedModels.map((model) => (
              <option key={model} value={model} />
            ))}
          </datalist>

          {installedModels.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-900">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                Installed in Ollama:
              </span>
              {installedModels.map((m) => (
                <span
                  key={m}
                  className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  {m}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-900/40">
          <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
            {toast ? (
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                {toast}
              </span>
            ) : isDirty ? (
              <span>You have unsaved changes.</span>
            ) : (
              <span>All changes saved locally.</span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              Reset defaults
            </button>
            <button
              type="submit"
              disabled={!isDirty}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              Save changes
            </button>
          </div>
        </div>
      </form>

      {/* Danger / Maintenance */}
      <section className="mt-6 rounded-xl border border-red-200/80 bg-white p-6 dark:border-red-900/50 dark:bg-zinc-950">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Clear Local Preferences
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Removes saved browser settings from{" "}
              <span className="font-mono">localStorage</span> without affecting
              your PostgreSQL database or indexed repositories.
            </p>
          </div>
          <button
            type="button"
            onClick={clearLocalData}
            className="shrink-0 rounded-lg border border-red-300 px-3.5 py-2 text-xs font-medium text-red-700 transition hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/50"
          >
            Clear storage
          </button>
        </div>
      </section>
    </main>
  );
}
