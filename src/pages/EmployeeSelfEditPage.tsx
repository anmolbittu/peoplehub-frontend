import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  FileText,
  MapPin,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ActionDialog } from "../components/ActionDialog";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { apiErrorMessage } from "../services/api";
import { documentService } from "../services/documentService";
import { employeeService } from "../services/employeeService";
import type {
  Address,
  DocumentType,
  EmergencyContact,
  Employee,
  EmployeeDocument,
} from "../types";
import { shortDate } from "../utils/format";

interface DocumentDraft {
  documentTypeId: number | null;
  documentName: string;
  documentNumber: string;
  expiryDate: string;
  file: File | null;
}

const emptyDocumentDraft = (): DocumentDraft => ({
  documentTypeId: null,
  documentName: "",
  documentNumber: "",
  expiryDate: "",
  file: null,
});

const emptyAddress = (): Address => ({
  addressType: "OTHER",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "India",
  primary: false,
});

const emptyEmergencyContact = (): EmergencyContact => ({
  name: "",
  relationship: "",
  phone: "",
  alternatePhone: "",
  email: "",
});

export default function EmployeeSelfEditPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [personalDetails, setPersonalDetails] = useState({
    personalEmail: "",
    phone: "",
    alternatePhone: "",
    maritalStatus: "",
    bloodGroup: "",
  });
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [documentDraft, setDocumentDraft] =
    useState<DocumentDraft>(emptyDocumentDraft);
  const [documentToDelete, setDocumentToDelete] =
    useState<EmployeeDocument | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const activeDocumentTypes = useMemo(
    () => documentTypes.filter((type) => type.status === "ACTIVE"),
    [documentTypes],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [record, typeList, documentList] = await Promise.all([
        employeeService.me(),
        documentService.types(),
        documentService.mine(),
      ]);

      setEmployee(record);
      setPersonalDetails({
        personalEmail: record.personalEmail ?? "",
        phone: record.phone ?? "",
        alternatePhone: record.alternatePhone ?? "",
        maritalStatus: record.maritalStatus ?? "",
        bloodGroup: record.bloodGroup ?? "",
      });
      setAddresses(
        record.addresses.length ? record.addresses : [emptyAddress()],
      );
      setContacts(
        record.emergencyContacts.length
          ? record.emergencyContacts
          : [emptyEmergencyContact()],
      );
      setDocumentTypes(typeList);
      setDocuments(documentList);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateAddress = (
    index: number,
    key: keyof Address,
    value: string | boolean,
  ) => {
    setAddresses((current) =>
      current.map((address, addressIndex) =>
        addressIndex === index ? { ...address, [key]: value } : address,
      ),
    );
  };

  const addAddress = () =>
    setAddresses((current) => [...current, emptyAddress()]);

  const removeAddress = (index: number) => {
    setAddresses((current) =>
      current.filter((_, addressIndex) => addressIndex !== index),
    );
  };

  const updateContact = (
    index: number,
    key: keyof EmergencyContact,
    value: string,
  ) => {
    setContacts((current) =>
      current.map((contact, contactIndex) =>
        contactIndex === index ? { ...contact, [key]: value } : contact,
      ),
    );
  };

  const addContact = () =>
    setContacts((current) => [...current, emptyEmergencyContact()]);

  const removeContact = (index: number) => {
    setContacts((current) =>
      current.filter((_, contactIndex) => contactIndex !== index),
    );
  };

  const saveContactDetails = async () => {
    setSaving(true);
    setError("");
    setSaved(false);

    try {
      const cleanedContacts = contacts.filter(
        (contact) => contact.name.trim() && contact.phone.trim(),
      );

      const cleanedAddresses = addresses.map(
        ({ id: _id, ...address }) => address,
      );
      const contactsWithoutIds = cleanedContacts.map(
        ({ id: _id, ...contact }) => contact,
      );

      const updated = await employeeService.updateMyContactDetails({
        personalEmail: personalDetails.personalEmail.trim(),
        phone: personalDetails.phone.trim(),
        alternatePhone: personalDetails.alternatePhone.trim(),
        maritalStatus: personalDetails.maritalStatus,
        bloodGroup: personalDetails.bloodGroup,
        addresses: cleanedAddresses,
        emergencyContacts: contactsWithoutIds,
      });

      setEmployee(updated);
      setPersonalDetails({
        personalEmail: updated.personalEmail ?? "",
        phone: updated.phone ?? "",
        alternatePhone: updated.alternatePhone ?? "",
        maritalStatus: updated.maritalStatus ?? "",
        bloodGroup: updated.bloodGroup ?? "",
      });
      setAddresses(
        updated.addresses.length ? updated.addresses : [emptyAddress()],
      );
      setContacts(
        updated.emergencyContacts.length
          ? updated.emergencyContacts
          : [emptyEmergencyContact()],
      );
      setSaved(true);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const uploadDocument = async () => {
    if (!employee || !documentDraft.documentTypeId || !documentDraft.file) {
      setError("Select a document type and file before uploading.");
      return;
    }

    setUploading(true);
    setError("");
    try {
      await documentService.upload(employee.id, {
        documentTypeId: documentDraft.documentTypeId,
        documentName: documentDraft.documentName.trim() || undefined,
        documentNumber: documentDraft.documentNumber.trim() || undefined,
        expiryDate: documentDraft.expiryDate || undefined,
        file: documentDraft.file,
      });

      setDocuments(await documentService.mine());
      setDocumentDraft(emptyDocumentDraft());
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setUploading(false);
    }
  };

  const deleteDocument = async () => {
    if (!documentToDelete) return;

    setDeleting(true);
    setError("");
    try {
      await documentService.remove(documentToDelete.id);
      setDocumentToDelete(null);
      setDocuments(await documentService.mine());
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading profile editor…" />;
  if (!employee)
    return <ErrorAlert message={error || "Employee profile was not found."} />;

  return (
    <>
      <PageHeader
        title="Edit my profile"
        description="Update your personal details, addresses, emergency contacts and documents. HR-controlled work and salary information remains read-only."
        actions={
          <Link to="/profile" className="btn-secondary">
            <ArrowLeft size={16} />
            Back to profile
          </Link>
        }
      />

      <ErrorAlert message={error} />
      {saved && (
        <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
          Profile contact details updated successfully.
        </div>
      )}

      <div className="space-y-6">
        <section className="card p-6">
          <SectionHeading
            icon={<ShieldCheck size={19} />}
            title="1. Personal information"
            description="Update your personal email, phone, marital status and blood group."
          />
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field
              label="Personal email"
              type="email"
              value={personalDetails.personalEmail}
              onChange={(value) =>
                setPersonalDetails((c) => ({ ...c, personalEmail: value }))
              }
            />
            <Field
              label="Personal phone"
              value={personalDetails.phone}
              onChange={(value) =>
                setPersonalDetails((c) => ({ ...c, phone: value }))
              }
            />
            <Field
              label="Alternate phone"
              value={personalDetails.alternatePhone}
              onChange={(value) =>
                setPersonalDetails((c) => ({ ...c, alternatePhone: value }))
              }
            />
            <label>
              <span className="label">Marital status</span>
              <select
                className="select"
                value={personalDetails.maritalStatus}
                onChange={(e) =>
                  setPersonalDetails((c) => ({
                    ...c,
                    maritalStatus: e.target.value,
                  }))
                }
              >
                <option value="">Select</option>
                <option value="SINGLE">Single</option>
                <option value="MARRIED">Married</option>
                <option value="DIVORCED">Divorced</option>
                <option value="WIDOWED">Widowed</option>
              </select>
            </label>
            <label>
              <span className="label">Blood group</span>
              <select
                className="select"
                value={personalDetails.bloodGroup}
                onChange={(e) =>
                  setPersonalDetails((c) => ({
                    ...c,
                    bloodGroup: e.target.value,
                  }))
                }
              >
                <option value="">Select</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(
                  (group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
        </section>

        <section className="card p-6">
          <SectionHeading
            icon={<MapPin size={19} />}
            title="2. Addresses"
            description="Edit existing addresses or add another address."
            action={
              <button
                type="button"
                className="btn-secondary"
                onClick={addAddress}
              >
                <Plus size={15} />
                Add address
              </button>
            }
          />

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            {addresses.map((address, index) => (
              <div
                key={address.id ?? index}
                className="rounded-3xl border border-slate-200 bg-slate-50/60 p-5 dark:border-slate-700 dark:bg-slate-800/50"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <strong>Address {index + 1}</strong>
                  <button
                    type="button"
                    className="icon-button text-rose-600"
                    title="Remove address"
                    onClick={() => removeAddress(index)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    label="Address type"
                    value={address.addressType}
                    onChange={(value) =>
                      updateAddress(index, "addressType", value.toUpperCase())
                    }
                  />
                  <Field
                    label="Address line 1"
                    value={address.addressLine1 ?? ""}
                    onChange={(value) =>
                      updateAddress(index, "addressLine1", value)
                    }
                  />
                  <Field
                    label="Address line 2"
                    value={address.addressLine2 ?? ""}
                    onChange={(value) =>
                      updateAddress(index, "addressLine2", value)
                    }
                  />
                  <Field
                    label="City"
                    value={address.city ?? ""}
                    onChange={(value) => updateAddress(index, "city", value)}
                  />
                  <Field
                    label="State"
                    value={address.state ?? ""}
                    onChange={(value) => updateAddress(index, "state", value)}
                  />
                  <Field
                    label="Postal code"
                    value={address.postalCode ?? ""}
                    onChange={(value) =>
                      updateAddress(index, "postalCode", value)
                    }
                  />
                  <Field
                    label="Country"
                    value={address.country ?? ""}
                    onChange={(value) => updateAddress(index, "country", value)}
                  />
                  <label className="flex items-end gap-2 pb-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={address.primary}
                      onChange={(event) =>
                        updateAddress(index, "primary", event.target.checked)
                      }
                    />
                    Primary address
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-6">
          <SectionHeading
            icon={<ShieldCheck size={19} />}
            title="3. Emergency contacts"
            description="Edit existing contacts or add another emergency contact."
            action={
              <button
                type="button"
                className="btn-secondary"
                onClick={addContact}
              >
                <Plus size={15} />
                Add contact
              </button>
            }
          />

          <div className="mt-5 space-y-4">
            {contacts.map((contact, index) => (
              <div
                key={contact.id ?? index}
                className="rounded-3xl border border-slate-200 bg-slate-50/60 p-5 dark:border-slate-700 dark:bg-slate-800/50"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <strong>Contact {index + 1}</strong>
                  <button
                    type="button"
                    className="icon-button text-rose-600"
                    title="Remove contact"
                    onClick={() => removeContact(index)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  <Field
                    label="Name *"
                    value={contact.name}
                    onChange={(value) => updateContact(index, "name", value)}
                  />
                  <Field
                    label="Relationship"
                    value={contact.relationship ?? ""}
                    onChange={(value) =>
                      updateContact(index, "relationship", value)
                    }
                  />
                  <Field
                    label="Phone *"
                    value={contact.phone}
                    onChange={(value) => updateContact(index, "phone", value)}
                  />
                  <Field
                    label="Alternate phone"
                    value={contact.alternatePhone ?? ""}
                    onChange={(value) =>
                      updateContact(index, "alternatePhone", value)
                    }
                  />
                  <Field
                    label="Email"
                    type="email"
                    value={contact.email ?? ""}
                    onChange={(value) => updateContact(index, "email", value)}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="button"
            className="btn-primary"
            disabled={saving}
            onClick={() => void saveContactDetails()}
          >
            <Save size={16} />
            {saving ? "Saving…" : "Save personal & contact details"}
          </button>
        </div>

        <section className="card p-6">
          <SectionHeading
            icon={<ShieldCheck size={19} />}
            title="4. Bank accounts"
            description="Add accounts, keep previous accounts as history, and request a new primary salary account."
            action={
              <Link to="/bank-accounts" className="btn-secondary">
                Manage bank accounts
              </Link>
            }
          />
        </section>

        <section className="card p-6">
          <SectionHeading
            icon={<FileText size={19} />}
            title="5. Documents"
            description="Your employee documents are available only in this profile edit screen."
          />

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <label>
              <span className="label">Document type *</span>
              <select
                className="select"
                value={documentDraft.documentTypeId ?? ""}
                onChange={(event) =>
                  setDocumentDraft((current) => ({
                    ...current,
                    documentTypeId: event.target.value
                      ? Number(event.target.value)
                      : null,
                  }))
                }
              >
                <option value="">Select type</option>
                {activeDocumentTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </label>

            <Field
              label="Document name"
              value={documentDraft.documentName}
              onChange={(value) =>
                setDocumentDraft((current) => ({
                  ...current,
                  documentName: value,
                }))
              }
            />
            <Field
              label="Document number"
              value={documentDraft.documentNumber}
              onChange={(value) =>
                setDocumentDraft((current) => ({
                  ...current,
                  documentNumber: value,
                }))
              }
            />
            <Field
              label="Expiry date"
              type="date"
              value={documentDraft.expiryDate}
              onChange={(value) =>
                setDocumentDraft((current) => ({
                  ...current,
                  expiryDate: value,
                }))
              }
            />

            <label>
              <span className="label">File *</span>
              <input
                ref={fileInputRef}
                className="input"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx"
                onChange={(event) =>
                  setDocumentDraft((current) => ({
                    ...current,
                    file: event.target.files?.[0] ?? null,
                  }))
                }
              />
            </label>
          </div>

          <button
            type="button"
            className="btn-primary mt-4"
            disabled={uploading}
            onClick={() => void uploadDocument()}
          >
            <Upload size={16} />
            {uploading ? "Uploading…" : "Upload document"}
          </button>

          <div className="mt-6">
            {documents.length === 0 ? (
              <p className="text-sm text-slate-500">
                No documents uploaded yet.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {documents.map((document) => (
                  <article
                    key={document.id}
                    className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-700 dark:bg-slate-800/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold">{document.documentType}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {document.documentName}
                        </p>
                      </div>
                      <span className="badge bg-emerald-50 text-emerald-700">
                        {document.status}
                      </span>
                    </div>
                    <div className="mt-3 space-y-1 text-xs text-slate-500">
                      <p>Number: {document.documentNumber ?? "—"}</p>
                      <p>Expiry: {shortDate(document.expiryDate)}</p>
                    </div>
                    <div className="mt-4 flex gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          void documentService.download(
                            document.id,
                            document.fileName,
                          )
                        }
                      >
                        <Download size={14} />
                        Download
                      </button>
                      <button
                        type="button"
                        className="icon-button text-rose-600"
                        title="Delete document"
                        onClick={() => setDocumentToDelete(document)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <ActionDialog
        open={Boolean(documentToDelete)}
        title="Delete document?"
        description={
          documentToDelete
            ? `${documentToDelete.documentType} · ${documentToDelete.fileName}`
            : undefined
        }
        confirmLabel="Delete document"
        tone="danger"
        busy={deleting}
        onCancel={() => setDocumentToDelete(null)}
        onConfirm={() => void deleteDocument()}
      />
    </>
  );
}

function SectionHeading({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-500/10">
          {icon}
        </div>
        <div>
          <h2 className="font-bold text-slate-900 dark:text-white">{title}</h2>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label>
      <span className="label">{label}</span>
      <input
        type={type}
        className="input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
