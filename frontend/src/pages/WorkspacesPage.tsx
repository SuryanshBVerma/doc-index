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
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 rounded-[2rem] bg-[#17212b] px-7 py-8 text-white shadow-[0_18px_45px_rgba(23,33,43,0.18)] sm:px-10 sm:py-10"><p className="eyebrow mb-3 text-[#d7a84f]">Shared access</p><h2 className="max-w-2xl text-4xl font-semibold tracking-[-0.04em]">A clear home for team knowledge.</h2><p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300">Create a shared space, invite teammates by email, then choose that workspace when you upload a document with Team access. Everyone in the space can read those indexed documents.</p><div className="mt-7 flex flex-wrap gap-3 text-xs font-semibold uppercase tracking-wider"><span className="rounded-full bg-white/10 px-3 py-2 text-teal-200">1. Create a space</span><span className="rounded-full bg-white/10 px-3 py-2 text-teal-200">2. Invite people</span><span className="rounded-full bg-[#d7a84f] px-3 py-2 text-[#17212b]">3. Share documents</span></div></div>
      <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
      <div className="studio-card p-6">
        <div className="mb-5 flex items-center justify-between"><h3 className="text-lg font-semibold text-slate-900">Your spaces</h3><span className="text-xs text-slate-400">{workspaces.length} total</span></div>
        <form onSubmit={handleCreate} className="mb-5 flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Product team"
            className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
          />
          <button className="rounded-xl bg-[#17212b] px-4 text-sm font-semibold text-white">Create</button>
        </form>
        {workspaces.length === 0 && <div className="rounded-2xl border border-dashed border-teal-200 bg-teal-50/60 p-6 text-sm leading-6 text-slate-600">No shared spaces yet. Create your first one above, then invite teammates to make Team access useful.</div>}
        <ul className="space-y-2">
          {workspaces.map((ws) => (
            <li key={ws.id}>
              <button
                onClick={() => setSelectedId(ws.id)}
                  className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                    selectedId === ws.id ? "border-teal-300 bg-teal-50" : "border-slate-100 bg-white hover:border-teal-200 hover:bg-slate-50"
                }`}
              >
                <span className="block font-semibold text-slate-800">{ws.name}</span><span className="mt-1 block text-xs text-slate-400">{ws.members.length} member{ws.members.length === 1 ? "" : "s"}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {selectedId && (
        <div className="studio-card p-6">
          <p className="eyebrow mb-2">Access roster</p><h3 className="text-xl font-semibold text-slate-900 mb-1">Workspace members</h3><p className="mb-5 text-sm text-slate-500">Everyone listed here can read documents assigned to this workspace.</p>
          {error && <p className="text-red-600 text-sm mb-2">{error}</p>}
          <form onSubmit={handleAddMember} className="mb-5 flex gap-2">
            <input
              type="email"
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="teammate@example.com"
              className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-teal-500 focus:bg-white"
            />
            <button className="rounded-xl bg-[#d7a84f] px-4 text-sm font-semibold text-[#17212b]">Invite</button>
          </form>
          <ul className="space-y-1">
            {members.map((m) => (
              <li key={m.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm">
                <span><span className="block font-semibold text-slate-800">{m.user.name}</span><span className="text-xs text-slate-500">{m.user.email}</span></span><span className="text-[10px] font-semibold uppercase tracking-wider text-teal-700">{m.role}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      </div></div>
  );
}
