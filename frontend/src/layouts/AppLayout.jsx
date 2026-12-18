import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/tasks", label: "My tasks", icon: CheckSquare },
];

function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <div className="h-7 w-7 rounded-md bg-[#171717] text-white flex items-center justify-center">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="5" height="5" stroke="currentColor" strokeWidth="1.5" />
          <rect x="9" y="2" width="5" height="12" stroke="currentColor" strokeWidth="1.5" />
          <rect x="2" y="9" width="5" height="5" fill="currentColor" />
        </svg>
      </div>
      <span className="text-base font-semibold tracking-tight text-[#171717]">ARTH</span>
    </div>
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex items-center justify-between px-2 pt-2">
          <BrandMark />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded-lg text-[#737373] hover:bg-[#f4f4f5]"
            aria-label="Close navigation"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <p className="px-2 mt-6 mb-2 text-xs font-medium text-[#737373]">Workspace</p>
        <nav className="space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `h-9 px-2 rounded-lg flex items-center gap-2 text-sm font-medium transition-colors duration-150 ease-arth ${
                    isActive
                      ? "bg-[#f4f4f5] text-[#171717] border border-[#171717]/8"
                      : "text-[#525252] hover:bg-[#f4f4f5]/70 hover:text-[#171717]"
                  }`
                }
              >
                <span className="w-5 flex items-center justify-center shrink-0">
                  <Icon size={16} strokeWidth={1.5} className="text-[#737373]" />
                </span>
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#171717]/8 pt-4 space-y-2">
        <div className="p-2">
          <p className="text-sm font-medium text-[#171717] truncate">{user?.name}</p>
          <p className="text-xs text-[#737373] truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full h-9 px-2 rounded-lg flex items-center gap-2 text-sm font-medium text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717] transition-colors duration-150 ease-arth focus:outline-none focus:ring-2 focus:ring-[#2563eb]/40"
        >
          <span className="w-5 flex items-center justify-center shrink-0">
            <LogOut size={16} strokeWidth={1.5} className="text-[#737373]" />
          </span>
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#fafafa] text-[#171717] flex">
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-[#171717]/8 bg-white">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-black/25"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-64 bg-white border-r border-[#171717]/8"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 border-b border-[#171717]/8 bg-white px-6 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#171717]/8 text-[#525252] hover:bg-[#f4f4f5]"
              aria-label="Open navigation"
            >
              <Menu size={16} strokeWidth={1.5} />
            </button>
            <span className="text-xs font-mono text-[#737373]">
              PBAC · Policy-governed workspace
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-[#737373]">{user?.email}</span>
            <span className="h-7 px-3 rounded-md border border-[#171717]/8 bg-[#fafafa] text-xs font-medium text-[#171717] inline-flex items-center">
              {user?.name}
            </span>
          </div>
        </header>

        <main className="flex-1 px-6 sm:px-8 py-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
