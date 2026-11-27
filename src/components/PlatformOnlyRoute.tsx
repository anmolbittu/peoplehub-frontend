import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { saasService } from "../services/saasService";

/** The backend is the authority. A global HRMS ADMIN is NOT a platform admin. */
export function PlatformOnlyRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [state, setState] = useState<"checking" | "allowed" | "denied">(
    "checking",
  );

  useEffect(() => {
    if (!user || loading) return;
    let alive = true;
    setState("checking");
    saasService
      .companies()
      .then(() => {
        if (alive) setState("allowed");
      })
      .catch(() => {
        if (alive) setState("denied");
      });
    return () => {
      alive = false;
    };
  }, [user?.id, loading]);

  if (loading || state === "checking") {
    return (
      <div className="min-h-screen bg-slate-950 p-10 text-center text-slate-200">
        Verifying platform access…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (state === "denied") return <Navigate to="/" replace />;
  return <>{children}</>;
}
