import { useState, type FormEvent } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { brandingService } from "../services/brandingService";

/** companyId: platform Super Admin; omit for authenticated company Admin. */
export function CompanyLogoEditor({
  companyId,
  companyName,
}: {
  companyId?: number;
  companyName: string;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file || saving) return;
    setError("");
    setMessage("");
    if (
      file.size > 1024 * 1024 ||
      !["image/png", "image/jpeg"].includes(file.type)
    ) {
      setError("Choose a PNG or JPEG logo under 1 MB.");
      return;
    }
    setSaving(true);
    try {
      await brandingService.upload(file, companyId);
      window.dispatchEvent(new Event("peoplehub:branding-changed"));
      setMessage("Logo saved to this company's registry record.");
      setFile(null);
    } catch {
      setError(
        "Unable to save logo. Check your company Admin access and image size.",
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (saving || !window.confirm(`Remove ${companyName}'s logo?`)) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await brandingService.remove(companyId);
      window.dispatchEvent(new Event("peoplehub:branding-changed"));
      setMessage("Logo removed from this company registry record.");
    } catch {
      setError("Unable to remove logo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border bg-white p-5 space-y-3 text-slate-900">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <ImagePlus size={20} /> Company logo & favicon
      </h2>
      <p className="text-sm text-slate-600">
        Upload a square PNG or JPEG (up to 1 MB). This logo is stored only for{" "}
        <strong>{companyName}</strong>. The main Iiiqbets software branding
        stays unchanged; this logo is specific to the company.
      </p>
      <form
        onSubmit={(e) => void save(e)}
        className="flex flex-wrap gap-3 items-center"
      >
        <input
          aria-label="Company logo"
          type="file"
          accept="image/png,image/jpeg"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-sm"
        />
        <button
          type="submit"
          disabled={!file || saving}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {saving ? "Saving..." : "Upload logo"}
        </button>
        <button
          type="button"
          onClick={() => void remove()}
          disabled={saving}
          className="inline-flex gap-2 rounded-lg border px-3 py-2 text-red-700 disabled:opacity-50"
        >
          <Trash2 size={16} /> Remove
        </button>
      </form>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-green-700">
          {message}
        </p>
      )}
    </section>
  );
}
