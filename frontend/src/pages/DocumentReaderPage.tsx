import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useParams } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";
import {
  getDocument,
  getDocumentContent,
  getDocumentAccess,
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
  const [draftAccess, setDraftAccess] = useState<DocumentSummary["accessLevel"] | null>(null);
  const [draftWorkspaceId, setDraftWorkspaceId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [draftContent, setDraftContent] = useState("");
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [canEditDocument, setCanEditDocument] = useState(false);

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
    if (!id) return;
    getDocumentAccess(id).then((access) => setCanEditDocument(access.canEdit)).catch(() => setCanEditDocument(false));
  }, [id, document]);

  useEffect(() => {
    if (isOwner) listWorkspaces().then(setWorkspaces).catch(() => undefined);
  }, [isOwner]);

  useEffect(() => {
    if (!id || !document) return;
    if (document.sourceType === "MARKDOWN") {
      getDocumentContent(id)
        .then((value) => { setContent(value); setDraftContent(value); })
        .catch(() => setContent(null));
    }
  }, [id, document]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!document) return <p className="text-gray-500">Loading document...</p>;

  const canEditContent = canEditDocument;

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
    setDraftAccess(accessLevel);
    setDraftWorkspaceId(workspaceId);
  }

  async function saveAccess() {
    if (!id || !isOwner || !draftAccess) return;
    if (draftAccess === "TEAM" && !draftWorkspaceId) {
      setAccessError("Choose a workspace before saving Team access.");
      return;
    }
    setAccessBusy(true);
    setAccessError(null);
    try {
      const updated = await updateDocument(id, { accessLevel: draftAccess, workspaceId: draftWorkspaceId });
      setDocument(updated);
      setDraftAccess(null);
    } catch {
      setAccessError("Could not update document access. Check that you belong to the selected workspace.");
    } finally {
      setAccessBusy(false);
    }
  }

  async function saveContent() {
    if (!id || !draftContent || !document || !canEditDocument) return;
    setEditBusy(true);
    setEditError(null);
    try {
      await updateDocument(id, { content: draftContent });
      setContent(draftContent);
      setEditing(false);
    } catch {
      setEditError("Could not save document changes.");
    } finally {
      setEditBusy(false);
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

      <div className="studio-card p-6">
        {document.sourceType === "MARKDOWN" && canEditContent && <div className="mb-5 flex justify-end gap-2"><button type="button" onClick={() => setEditing(!editing)} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">{editing ? "Cancel edit" : "Edit document"}</button>{editing && <button type="button" onClick={saveContent} disabled={editBusy} className="rounded-xl bg-[#d7a84f] px-3 py-2 text-sm font-semibold text-[#17212b]">{editBusy ? "Saving..." : "Save changes"}</button>}</div>}
        {editError && <p className="mb-4 text-sm text-red-600">{editError}</p>}
        {editing && <textarea value={draftContent} onChange={(event) => setDraftContent(event.target.value)} className="min-h-[28rem] w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-sm leading-6 outline-none focus:border-teal-500" />}
        {!editing && document.sourceType === "PDF" && <a href={`${import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000"}/documents/${document.id}/content`} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">Open PDF</a>}
        {!editing && document.sourceType !== "PDF" && content !== null && <pre className="whitespace-pre-wrap font-sans text-gray-800">{content}</pre>}
        {!editing && document.sourceType !== "PDF" && content === null && <p className="text-gray-400">No content available.</p>}
      </div>

      {isOwner && (
        <section className="studio-card mt-6 p-6">
          <p className="eyebrow mb-2">Sharing settings</p>
          <h3 className="text-lg font-semibold text-slate-900">Who can access this document?</h3>
          <p className="mt-1 text-sm text-slate-500">Change the broad access level, or add individual people below.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Access level
              <select value={draftAccess ?? document.accessLevel} disabled={accessBusy} onChange={(e) => handleAccessChange(e.target.value as DocumentSummary["accessLevel"], e.target.value === "TEAM" ? document.workspaceId : null)} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm">
                <option value="PRIVATE">Private · only you</option><option value="TEAM">Team workspace</option><option value="PUBLIC">Public · signed-in users</option>
              </select>
            </label>
            {(draftAccess ?? document.accessLevel) === "TEAM" && <label className="text-sm font-medium text-slate-700">Workspace
              <select value={draftWorkspaceId ?? document.workspaceId ?? ""} disabled={accessBusy} onChange={(e) => handleAccessChange("TEAM", e.target.value || null)} className="mt-2 min-h-11 w-full rounded-xl border border-teal-300 bg-teal-50 px-3 text-sm">
                <option value="">Select workspace</option>{workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
              </select>
            </label>}
          </div>
          {draftAccess && <button type="button" onClick={saveAccess} disabled={accessBusy} className="mt-4 rounded-xl bg-[#d7a84f] px-4 py-2 text-sm font-semibold text-[#17212b]">{accessBusy ? "Saving..." : "Save access changes"}</button>}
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
