import { useEffect, useId, useState } from "react";
import { Building2, ChevronDown, Layers3 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  clearSelectedCompany,
  selectCompany,
  useSelectedCompany,
} from "../context/SelectedCompany";
import { saasService, type Company } from "../services/saasService";

type Props = {
  companies?: Company[];
  onPlatform?: () => void;
  onSwitched?: () => void;
};

/** One workspace switcher for the platform sidebar and the selected-company HRMS sidebar.
 * Selection is a UI preference; the backend must verify the requested company for every API.
 */
export function PlatformWorkspaceSwitcher({
  companies,
  onPlatform,
  onSwitched,
}: Props) {
  const id = useId();
  const navigate = useNavigate();
  const selected = useSelectedCompany();
  const [loaded, setLoaded] = useState<Company[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (companies) return;
    let alive = true;
    saasService
      .companies()
      .then((result) => {
        if (alive) {
          setLoaded(result);
          setError("");
        }
      })
      .catch(() => {
        if (alive)
          setError(
            "Company list unavailable. You can still return to the platform.",
          );
      });
    return () => {
      alive = false;
    };
  }, [companies]);

  const choices = companies ?? loaded;
  const activeCompanies = choices.filter((item) => item.status === "ACTIVE");
  const selectedPresent =
    selected && !activeCompanies.some((item) => item.id === selected.id);

  function changeWorkspace(value: string) {
    if (value === "platform") {
      clearSelectedCompany();
      onSwitched?.();
      onPlatform?.();
      navigate("/super-admin?view=companies");
      return;
    }
    const company = activeCompanies.find((item) => item.id === Number(value));
    if (!company) return;
    selectCompany(company);
    onSwitched?.();
    navigate("/");
  }

  return (
    <div className="mb-5">
      <label
        htmlFor={id}
        className="mb-2 flex items-center gap-2 px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400"
      >
        <Layers3 size={14} /> Workspace
      </label>
      <div className="relative">
        <Building2
          size={17}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-violet-300"
        />
        <select
          id={id}
          aria-label="Switch between Super Admin and company HRMS"
          value={selected ? String(selected.id) : "platform"}
          onChange={(event) => changeWorkspace(event.target.value)}
          className="w-full appearance-none rounded-2xl border border-white/20 bg-[#1c2944] py-3 pl-10 pr-9 text-sm font-semibold text-white outline-none transition hover:border-violet-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-500/30"
        >
          <option value="platform">All companies · Super Admin</option>
          {selectedPresent && (
            <option value={selected.id}>
              {selected.companyName} · Current
            </option>
          )}
          {activeCompanies.map((item) => (
            <option key={item.id} value={item.id}>
              {item.companyName}
            </option>
          ))}
        </select>
        <ChevronDown
          size={16}
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-300"
        />
      </div>
      {selected && (
        <p className="mt-2 flex items-center gap-1.5 px-2 text-[11px] text-violet-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Admin view · {selected.slug}
        </p>
      )}
      {error && <p className="mt-2 px-2 text-xs text-amber-200">{error}</p>}
    </div>
  );
}
