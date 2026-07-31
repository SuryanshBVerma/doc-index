import { NavLink, Outlet } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

export function AppShell() {
  const { user, logout } = useAuth();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${isActive ? "bg-teal-50 font-semibold text-teal-800" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`;

  return (
    <div className="min-h-screen lg:flex">
      <aside className="flex min-h-screen w-full flex-col bg-[#17212b] p-5 text-white lg:fixed lg:inset-y-0 lg:w-64">
        <div className="mb-12 flex items-center gap-3 px-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#d7a84f] text-sm font-black text-[#17212b]">D</span>
          <div>
            <h1 className="font-semibold tracking-tight">Doc-Index</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Local knowledge base</p>
          </div>
        </div>
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Workspace</p>
        <nav className="flex-1 space-y-1">
          <NavLink to="/" end className={({ isActive }) => `${linkClass({ isActive })} ${isActive ? "!bg-white/10 !text-white" : "!text-slate-400 hover:!bg-white/5 hover:!text-white"}`}>
            <span className="text-base">⌂</span> Overview
          </NavLink>
          <NavLink to="/documents" className={({ isActive }) => `${linkClass({ isActive })} ${isActive ? "!bg-white/10 !text-white" : "!text-slate-400 hover:!bg-white/5 hover:!text-white"}`}>
            <span className="text-base">▤</span> Documents
          </NavLink>
          <NavLink to="/workspaces" className={({ isActive }) => `${linkClass({ isActive })} ${isActive ? "!bg-white/10 !text-white" : "!text-slate-400 hover:!bg-white/5 hover:!text-white"}`}>
            <span className="text-base">◎</span> Workspaces
          </NavLink>
          <NavLink to="/search" className={({ isActive }) => `${linkClass({ isActive })} ${isActive ? "!bg-white/10 !text-white" : "!text-slate-400 hover:!bg-white/5 hover:!text-white"}`}>
            <span className="text-base">⌕</span> Ask your library
          </NavLink>
        </nav>
        <div className="mt-8 border-t border-white/10 pt-4">
          <p className="truncate text-sm font-medium text-white">{user?.name}</p>
          <p className="mt-1 truncate text-xs text-slate-400">{user?.email}</p>
          <button onClick={logout} className="mt-4 text-xs font-semibold text-[#e7bd68] hover:text-white">
            Sign out
          </button>
        </div>
      </aside>
      <main className="min-h-screen flex-1 px-5 py-8 sm:px-8 lg:ml-64 lg:px-12 lg:py-10">
        <Outlet />
      </main>
    </div>
  );
}
