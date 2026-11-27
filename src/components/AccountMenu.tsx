import { useEffect, useRef, useState } from "react";
import { ChevronDown, KeyRound, LogOut, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Avatar } from "./Avatar";

/** One profile menu shared by the company header and Super Admin header. */
export function AccountMenu() {
  const { user, accountScope, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node))
        setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [open]);

  if (!user) return null;
  const profilePath =
    accountScope?.platformAdmin || !user.employeeId ? "/account" : "/profile";
  const displayedRole = accountScope?.platformAdmin ? "SUPER ADMIN" : user.role;
  const displayedName = user.fullName?.trim() || user.username;
  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };
  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      setOpen(false);
      navigate("/login", { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="relative" ref={root}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open profile menu"
        className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 pr-2 text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <Avatar name={displayedName} src={user.profilePhoto} size="sm" />
        <span className="hidden min-w-0 max-w-36 flex-col items-start leading-tight sm:flex">
          <span className="max-w-36 truncate text-xs font-semibold">
            {displayedName}
          </span>
          <span className="max-w-36 truncate text-[10px] font-medium text-violet-600 dark:text-violet-300">
            {displayedRole.replaceAll("_", " ")}
          </span>
        </span>
        <ChevronDown size={15} className="shrink-0" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-[100] mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-700">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {user.fullName}
            </p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
            <p className="text-xs text-violet-600">
              {displayedRole.replaceAll("_", " ")}
            </p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => go(profilePath)}
            className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800"
          >
            <UserRound size={16} /> My Profile
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => go("/change-password")}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800"
          >
            <KeyRound size={16} /> Change Password
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={() => void signOut()}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 disabled:opacity-60 dark:hover:bg-rose-950/30"
          >
            <LogOut size={16} /> {signingOut ? "Signing out…" : "Sign Out"}
          </button>
        </div>
      )}
    </div>
  );
}
