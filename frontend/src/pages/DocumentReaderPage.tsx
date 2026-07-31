import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useParams } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import {
  getDocument,
  getDocumentContent,
  getDocumentPermissions,
  revokeDocumentPermission,
  reindexDocument,
  setDocumentPermission,
  updateDocument,
} from "../api/documents";
import { listWorkspaces } from "../api/workspaces";
import type { Workspace } from "../api/workspaces";
import type { DocumentPermission, DocumentSummary } from "../api/documents";
import { AccessLevelBadge, IndexingStatusBadge } from "../components/Badges";

export function DocumentReaderPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [document, setDocument] = useState<DocumentSummary | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<DocumentPermission[]>([]);
  const [permissionEmail, setPermissionEmail] = useState("");
  const [permissionLevel, setPermissionLevel] = useState<"VIEW" | "EDIT">("VIEW");
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [accessBusy, setAccessBusy] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    getDocument(id)
      .then(setDocument)
      .catch(() => setError("You do not have access to this document."));
  }, [id]);

  useEffect(() => {
    if (!id || !document) return;
    if (document.indexingStatus === "PENDING" || document.indexingStatus === "INDEXING") {
      const interval = setInterval(() => {
        getDocument(id).then(setDocument);
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [id, document]);

  const isOwner = Boolean(user && document && user.id === document.ownerId);

  useEffect(() => {
    if (!id || !isOwner) return;
    getDocumentPermissions(id)
      .then(setPermissions)
      .catch(() => setPermissionError("Could not load document permissions."));
  }, [id, isOwner]);

  useEffect(() => {
    if (isOwner) listWorkspaces().then(setWorkspaces).catch(() => undefined);
  }, [isOwner]);

  useEffect(() => {
    if (!id || !document) return;
    if (document.sourceType === "MARKDOWN") {
      getDocumentContent(id)
        .then(setContent)
        .catch(() => setContent(null));
    }
  }, [id, document]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!document) return <p className="text-gray-500">Loading document...</p>;

  async function handleRetryIndexing() {
    if (!id) return;
    await reindexDocument(id);
    getDocument(id).then(setDocument);
  }

  async function handlePermissionSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!id || !permissionEmail.trim()) return;
    setPermissionBusy(true);
    setPermissionError(null);
    try {
      const grant = await setDocumentPermission(id, {
        email: permissionEmail.trim(),
        permission: permissionLevel,
      });
      setPermissions((current) => [
        ...current.filter((item) => item.userId !== grant.userId),
        grant,
      ]);
      setPermissionEmail("");
    } catch {
      setPermissionError("Could not update access. Check the email and try again.");
    } finally {
      setPermissionBusy(false);
    }
  }

  async function handlePermissionRevoke(userId: string) {
    if (!id) return;
    setPermissionBusy(true);
    setPermissionError(null);
    try {
      await revokeDocumentPermission(id, userId);
      setPermissions((current) => current.filter((item) => item.userId !== userId));
    } catch {
      setPermissionError("Could not revoke access. Please try again.");
    } finally {
      setPermissionBusy(false);
    }
  }

  async function handleAccessChange(accessLevel: DocumentSummary["accessLevel"], workspaceId: string | null) {
    if (!id || !isOwner) return;
    setAccessBusy(true);
    setAccessError(null);
    try {
      const updated = await updateDocument(id, { accessLevel, workspaceId });
      setDocument(updated);
    } catch {
      setAccessError("Could not update document access. Choose a workspace for team access.");
    } finally {
      setAccessBusy(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-2 mb-2">
        <h2 className="text-xl font-semibold text-gray-800">{document.title}</h2>
        <AccessLevelBadge level={document.accessLevel} />
        <IndexingStatusBadge status={document.indexingStatus} />
        {document.indexingStatus === "FAILED" && (
          <button
            onClick={handleRetryIndexing}
            className="text-xs text-blue-600 hover:underline"
          >
            Retry indexing
          </button>
        )}
      </div>
      {document.description && <p className="text-gray-500 mb-4">{document.description}</p>}

      <div className="bg-white rounded-lg shadow p-6">
        {document.sourceType === "PDF" ? (
          <a
            href={`${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000"}/documents/${document.id}/content`}
            target="_blank"
            rel="noreferrer"
            className="text-blue-600 hover:underline"
          >
            Open PDF
          </a>
        ) : content !== null ? (
          <pre className="whitespace-pre-wrap font-sans text-gray-800">{content}</pre>
        ) : (
          <p className="text-gray-400">No content available.</p>
        )}
      </div>

      {isOwner && (
        <section className="studio-card mt-6 p-6">
          <p className="eyebrow mb-2">Sharing settings</p>
          <h3 className="text-lg font-semibold text-slate-900">Who can access this document?</h3>
          <p className="mt-1 text-sm text-slate-500">Change the broad access level, or add individual people below.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Access level
              <select value={document.accessLevel} disabled={accessBusy} onChange={(e) => handleAccessChange(e.target.value as DocumentSummary["accessLevel"], e.target.value === "TEAM" ? document.workspaceId : null)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm">
                <option value="PRIVATE">Private · only you</option><option value="TEAM">Team workspace</option><option value="PUBLIC">Public · signed-in users</option>
              </select>
            </label>
            {document.accessLevel === "TEAM" && <label className="text-sm font-medium text-slate-700">Workspace
              <select value={document.workspaceId ?? ""} disabled={accessBusy} onChange={(e) => handleAccessChange("TEAM", e.target.value || null)} className="mt-2 min-h-11 w-full rounded-xl border border-teal-300 bg-teal-50 px-3 text-sm">
                <option value="">Select workspace</option>{workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
              </select>
            </label>}
          </div>
          {accessError && <p className="mt-3 text-sm text-red-600">{accessError}</p>}
          <div className="my-6 border-t border-slate-100" />
          <h3 className="text-lg font-semibold text-gray-800">People with direct access</h3>
          <p className="text-sm text-gray-500 mt-1">
            Direct access applies in addition to the document&apos;s {document.accessLevel.toLowerCase()} setting.
          </p>

          <form onSubmit={handlePermissionSubmit} className="mt-4 flex flex-wrap gap-2">
            <input
              type="email"
              value={permissionEmail}
              onChange={(e) => setPermissionEmail(e.target.value)}
              placeholder="person@example.com"
              aria-label="Person email"
              className="border rounded px-3 py-2 flex-1 min-w-56"
              disabled={permissionBusy}
              required
            />
            <select
              value={permissionLevel}
              onChange={(e) => setPermissionLevel(e.target.value as "VIEW" | "EDIT")}
              aria-label="Permission level"
              className="border rounded px-3 py-2"
              disabled={permissionBusy}
            >
              <option value="VIEW">Can view</option>
              <option value="EDIT">Can edit</option>
            </select>
            <button
              type="submit"
              disabled={permissionBusy}
              className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
            >
              {permissionBusy ? "Saving..." : "Save access"}
            </button>
          </form>

          {permissionError && <p className="text-red-600 text-sm mt-3">{permissionError}</p>}
          <ul className="mt-4 divide-y">
            {permissions.map((grant) => (
              <li key={grant.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-800">{grant.user.name}</p>
                  <p className="text-xs text-gray-500">{grant.user.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-600">
                    {grant.permission === "EDIT" ? "Can edit" : "Can view"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePermissionRevoke(grant.userId)}
                    disabled={permissionBusy}
                    className="text-sm text-red-600 hover:underline disabled:opacity-50"
                  >
                    Revoke
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {permissions.length === 0 && (
            <p className="text-sm text-gray-500 mt-4">No one has direct access yet.</p>
          )}
        </section>
      )}
    </div>
  );
}
