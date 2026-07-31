import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { createDocument } from "../api/documents";
import type { AccessLevel } from "../api/documents";
import { MarkdownEditor } from "../components/MarkdownEditor";
import { listWorkspaces } from "../api/workspaces";
import type { Workspace } from "../api/workspaces";

export function NewDocumentPage() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [accessLevel, setAccessLevel] = useState<AccessLevel>("PRIVATE");
  const [workspaceId, setWorkspaceId] = useState("");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [markdown, setMarkdown] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listWorkspaces().then(setWorkspaces).catch(() => undefined);
  }, []);

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    if (accessLevel === "TEAM" && !workspaceId) {
      setError("Choose a workspace for team access");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const doc = await createDocument({ title: title.trim(), accessLevel, workspaceId: workspaceId || undefined, content: markdown });
      navigate(`/documents/${doc.id}`);
    } catch {
      setError("Could not publish document.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <form onSubmit={handlePublish} className="mb-4 flex items-end gap-3">
        <div className="flex-1">
          <label className="block text-sm text-gray-600 mb-1" htmlFor="title">
            Title
          </label>
          <input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full border rounded px-3 py-2"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1" htmlFor="access">
            Access
          </label>
          <select
            id="access"
            value={accessLevel}
            onChange={(e) => { setAccessLevel(e.target.value as AccessLevel); if (e.target.value !== "TEAM") setWorkspaceId(""); }}
            className="border rounded px-3 py-2"
          >
            <option value="PRIVATE">Private</option>
            <option value="TEAM">Team workspace</option>
            <option value="PUBLIC">Public</option>
          </select>
        </div>
        {accessLevel === "TEAM" && <div>
          <label className="block text-sm text-gray-600 mb-1" htmlFor="workspace">Workspace</label>
          <select id="workspace" value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="border rounded px-3 py-2">
            <option value="">Select a workspace</option>
            {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
          </select>
        </div>}
        <button
          type="submit"
          disabled={submitting}
          className="bg-blue-600 text-white px-4 py-2 rounded font-medium disabled:opacity-50"
        >
          {submitting ? "Publishing..." : "Publish"}
        </button>
      </form>
      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

      <MarkdownEditor onChangeMarkdown={setMarkdown} />
    </div>
  );
}
