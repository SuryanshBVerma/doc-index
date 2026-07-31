import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { uploadDocument } from "../api/documents";
import type { AccessLevel } from "../api/documents";
import { listWorkspaces } from "../api/workspaces";
import type { Workspace } from "../api/workspaces";

export function UploadDocumentPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [accessLevel, setAccessLevel] = useState<AccessLevel>("PRIVATE");
  const [workspaceId, setWorkspaceId] = useState("");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listWorkspaces().then(setWorkspaces).catch(() => undefined);
  }, []);

  function handleAccessChange(value: AccessLevel) {
    setAccessLevel(value);
    if (value !== "TEAM") setWorkspaceId("");
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setFile(e.target.files?.[0] ?? null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !file) {
      setError("Title and file are required");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if (accessLevel === "TEAM" && !workspaceId) {
        setError("Choose a workspace for team access.");
        setSubmitting(false);
        return;
      }
      const doc = await uploadDocument({ title: title.trim(), accessLevel, workspaceId: workspaceId || undefined, file });
      navigate(`/documents/${doc.id}`);
    } catch {
      setError("Upload failed. Only PDF and Markdown files are supported.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8"><p className="eyebrow mb-2">Add to your library</p><h2 className="page-title mb-2">Upload a document</h2><p className="max-w-xl text-sm leading-6 text-slate-500">Bring in a PDF or Markdown file. We will index it locally so your answers stay grounded in your own workspace.</p></div>
      <form onSubmit={handleSubmit} className="studio-card grid gap-8 p-6 sm:p-8 md:grid-cols-[1fr_0.9fr]">
        <div className="space-y-5">
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        <div>
          <label className="eyebrow mb-2 block" htmlFor="title">
            Title
          </label>
          <input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
          />
        </div>
        <div>
          <label className="eyebrow mb-2 block" htmlFor="access">
            Access
          </label>
          <select
            id="access"
            value={accessLevel}
            onChange={(e) => handleAccessChange(e.target.value as AccessLevel)}
            className="min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none transition focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/10"
          >
            <option value="PRIVATE">Private</option>
            <option value="TEAM">Team workspace</option>
            <option value="PUBLIC">Public</option>
          </select>
        </div>
        {accessLevel === "TEAM" && <div>
          <label className="eyebrow mb-2 block" htmlFor="workspace">Workspace</label>
          <select id="workspace" value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="min-h-12 w-full rounded-xl border border-teal-300 bg-teal-50 px-4 text-sm outline-none focus:ring-4 focus:ring-teal-500/10">
            <option value="">Select a team workspace</option>
            {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
          </select>
          {workspaces.length === 0 && <p className="mt-2 text-xs text-amber-700">Create a workspace and add members before sharing with a team.</p>}
        </div>}
        <div>
          <label className="eyebrow mb-2 block" htmlFor="file">
            File (PDF or Markdown)
          </label>
          <input
            id="file"
            type="file"
            accept=".pdf,.md,.markdown"
            onChange={handleFileChange}
            className="block w-full rounded-xl border border-dashed border-teal-300 bg-teal-50/50 p-4 text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-[#17212b] file:px-3 file:py-2 file:font-semibold file:text-white hover:border-teal-500"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="min-h-12 w-full rounded-xl bg-[#d7a84f] px-4 font-semibold text-[#17212b] transition hover:bg-[#e7bd68] disabled:opacity-50"
        >
          {submitting ? "Uploading..." : "Upload"}
        </button>
        </div>
        <div className="rounded-2xl bg-[#17212b] p-6 text-white"><p className="eyebrow text-[#d7a84f]">Studio intake</p><h3 className="mt-3 text-xl font-semibold">Make it searchable.</h3><p className="mt-3 text-sm leading-6 text-slate-300">Your file is processed by the local PageIndex service. Once it is ready, you can ask questions and revisit saved searches from the library.</p><div className="mt-8 border-t border-white/10 pt-4 text-xs leading-5 text-slate-400">Supported formats<br /><span className="font-semibold text-white">PDF · Markdown</span></div></div>
      </form>
    </div>
  );
}
