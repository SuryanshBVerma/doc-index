import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import {
  addWorkspaceMember,
  createWorkspace,
  listWorkspaceMembers,
  listWorkspaces,
} from "../api/workspaces";
import type { Workspace, WorkspaceMember } from "../api/workspaces";

export function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [newName, setNewName] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [memberEmail, setMemberEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  function refreshWorkspaces() {
    listWorkspaces().then(setWorkspaces);
  }

  useEffect(refreshWorkspaces, []);

  useEffect(() => {
    if (!selectedId) return;
    listWorkspaceMembers(selectedId).then(setMembers);
  }, [selectedId]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    await createWorkspace(newName.trim());
    setNewName("");
    refreshWorkspaces();
  }

  async function handleAddMember(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !memberEmail.trim()) return;
    setError(null);
    try {
      await addWorkspaceMember(selectedId, memberEmail.trim());
      setMemberEmail("");
      const updated = await listWorkspaceMembers(selectedId);
      setMembers(updated);
    } catch {
      setError("Could not add member. Check the email and your permissions.");
    }
  }

  return (
    <div className="grid grid-cols-2 gap-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-800 mb-4">Workspaces</h2>
        <form onSubmit={handleCreate} className="flex gap-2 mb-4">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New workspace name"
            className="border rounded px-3 py-2 flex-1"
          />
          <button className="bg-blue-600 text-white px-3 py-2 rounded text-sm">Create</button>
        </form>
        <ul className="space-y-2">
          {workspaces.map((ws) => (
            <li key={ws.id}>
              <button
                onClick={() => setSelectedId(ws.id)}
                className={`w-full text-left px-3 py-2 rounded ${
                  selectedId === ws.id ? "bg-blue-100" : "bg-white hover:bg-gray-100"
                }`}
              >
                {ws.name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      {selectedId && (
        <div>
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Members</h3>
          {error && <p className="text-red-600 text-sm mb-2">{error}</p>}
          <form onSubmit={handleAddMember} className="flex gap-2 mb-4">
            <input
              type="email"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="member@example.com"
              className="border rounded px-3 py-2 flex-1"
            />
            <button className="bg-blue-600 text-white px-3 py-2 rounded text-sm">Add</button>
          </form>
          <ul className="space-y-1">
            {members.map((m) => (
              <li key={m.id} className="bg-white px-3 py-2 rounded shadow-sm text-sm">
                {m.user.name} ({m.user.email}) — {m.role}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
