import { NavLink, Outlet } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

export function AppShell() {
  const { user, logout } = useAuth();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `block px-3 py-2 rounded text-sm ${isActive ? "bg-blue-100 text-blue-700" : "text-gray-600 hover:bg-gray-100"}`;

  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className="w-56 border-r bg-white flex flex-col p-4">
        <h1 className="text-lg font-semibold text-gray-800 mb-6">Doc-Index</h1>
        <nav className="flex-1 space-y-1">
          <NavLink to="/" end className={linkClass}>
            Dashboard
          </NavLink>
          <NavLink to="/documents" className={linkClass}>
            Documents
          </NavLink>
          <NavLink to="/workspaces" className={linkClass}>
            Workspaces
          </NavLink>
          <NavLink to="/search" className={linkClass}>
            Search
          </NavLink>
        </nav>
        <div className="border-t pt-4 mt-4">
          <p className="text-sm text-gray-700 truncate">{user?.name}</p>
          <button onClick={logout} className="text-sm text-red-600 mt-2">
            Log out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-6">
        <Outlet />
      </main>
    </div>
  );
}
