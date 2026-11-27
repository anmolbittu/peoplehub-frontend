import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";
import {
  reportAccessService,
  type ReportAccess,
} from "../services/reportAccessService";
import type { ReportType } from "../services/reportService";

/** For UI visibility only. Every export must still be checked by the backend. */
export function useReportGrants() {
  const { user, accountScope } = useAuth();
  const selectedCompany = useSelectedCompany();
  const [grants, setGrants] = useState<ReportAccess[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setGrants([]);
    if (!user || (accountScope?.platformAdmin && !selectedCompany)) {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    setLoading(true);
    reportAccessService
      .mine()
      .then((data) => {
        if (active) setGrants(data);
      })
      .catch(() => {
        if (active) setGrants([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    user?.id,
    user?.role,
    accountScope?.platformAdmin,
    selectedCompany?.slug,
  ]);

  const canView = (type: ReportType) =>
    grants.some((g) => g.report === type && g.view);
  const canExport = (type: ReportType) =>
    grants.some((g) => g.report === type && g.export);
  return {
    grants,
    loading,
    canView,
    canExport,
    canViewReports: grants.some((g) => g.view),
  };
}
