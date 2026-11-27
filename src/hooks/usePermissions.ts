import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { userPermissionsService } from "../services/userPermissionsService";

export function usePermissions() {
  const location = useLocation();
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setPermissions(await userPermissionsService.getMine());
    } catch {
      setPermissions({}); // Fail closed on API failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, location.pathname]);
  useEffect(() => {
    const onFocus = () => {
      void refresh();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  return {
    loading,
    can: (code: string) => permissions[code] === true,
    refresh,
  };
}
