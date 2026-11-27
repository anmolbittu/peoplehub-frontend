import { useState } from "react";
import api, { API_ORIGIN, apiErrorMessage } from "../services/api";

export function TenantBrandingEditor({ slug }: { slug: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const save = async () => {
    if (!file) return;
    if (
      file.size > 1024 * 1024 ||
      !["image/png", "image/jpeg"].includes(file.type)
    ) {
      setError("Logo must be PNG/JPEG and no larger than 1 MB");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const data = new FormData();
      data.append("file", file);
      await api.put("/tenant/branding/logo", data, {
        headers: { "X-Company-Slug": slug, "Content-Type": undefined },
      });
      setFile(null);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="space-y-4 rounded-3xl border bg-white p-6">
      <h3 className="text-lg font-black">Company branding</h3>
      <img
        src={`${API_ORIGIN}/api/v1/branding/${slug}/logo?v=${version}`}
        alt="Company logo"
        className="h-20 w-36 rounded-xl object-contain"
      />
      <label className="block text-sm font-medium">
        Upload new company logo
        <input
          type="file"
          accept="image/png,image/jpeg"
          className="mt-2 block"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={!file || saving}
        className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        onClick={() => void save()}
      >
        {saving ? "Saving…" : "Save logo"}
      </button>
      <p className="text-xs text-slate-500">
        The logo is stored for this company only.
      </p>
    </div>
  );
}
