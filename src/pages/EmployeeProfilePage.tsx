import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeIndianRupee,
  BriefcaseBusiness,
  Building2,
  Camera,
  CreditCard,
  Download,
  Edit3,
  FileText,
  FileUp,
  Upload,
  Laptop,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  UserRound,
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { EmployeeCompensationPanel } from "../components/EmployeeCompensationPanel";
import { EmployeePfProfileCard } from "../components/EmployeePfProfileCard";
import { EmployeeTaxProfileCard } from "../components/EmployeeTaxProfileCard";
import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { PageHeader } from "../components/PageHeader";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";

import { apiErrorMessage } from "../services/api";
import { assetService } from "../services/assetService";
import { bankAccountService } from "../services/bankAccountService";
import { documentService } from "../services/documentService";
import { employeeService } from "../services/employeeService";
import { payrollService } from "../services/payrollService";
import { loanService } from "../services/loanService";
import { performanceService } from "../services/performanceService";
import { salaryService } from "../services/salaryService";

import type {
  AssetAssignment,
  BankAccount,
  Employee,
  EmployeeDocument,
  DocumentType,
  PayrollRecord,
  PerformanceReview,
  EmployeeLoan,
  SalaryStructure,
} from "../types";

import { money, shortDate } from "../utils/format";

type ProfileTab =
  | "PERSONAL"
  | "WORK"
  | "BANK"
  | "PF_TAX"
  | "COMPENSATION"
  | "DOCUMENTS"
  | "PAYROLL"
  | "LOANS"
  | "MORE";

const tabs: Array<{
  value: ProfileTab;
  label: string;
}> = [
  { value: "PERSONAL", label: "Personal Info" },
  { value: "WORK", label: "Work Info" },
  { value: "BANK", label: "Bank Info" },
  { value: "PF_TAX", label: "PF / Tax" },
  { value: "COMPENSATION", label: "Salary / Contract" },
  { value: "DOCUMENTS", label: "Documents" },
  { value: "PAYROLL", label: "Payslips" },
  { value: "LOANS", label: "Loans / Advances" },
  { value: "MORE", label: "More" },
];

function localToday() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function EmployeeProfilePage() {
  const { user } = useAuth();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const documentsRequested = searchParams.get("tab") === "documents";

  const canEdit = user?.role === "ADMIN" || user?.role === "HR";

  const [activeTab, setActiveTab] = useState<ProfileTab>(
    documentsRequested ? "DOCUMENTS" : "PERSONAL",
  );

  useEffect(() => {
    if (documentsRequested) setActiveTab("DOCUMENTS");
  }, [documentsRequested]);

  const [employee, setEmployee] = useState<Employee | null>(null);

  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);

  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);
  const [selectedDocType, setSelectedDocType] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [documentBusy, setDocumentBusy] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const [documentNotice, setDocumentNotice] = useState("");
  const documentFileInput = useRef<HTMLInputElement>(null);

  const [payslips, setPayslips] = useState<PayrollRecord[]>([]);

  const [salaryHistory, setSalaryHistory] = useState<SalaryStructure[]>([]);

  const [loans, setLoans] = useState<EmployeeLoan[]>([]);

  const [assets, setAssets] = useState<AssetAssignment[]>([]);

  const [reviews, setReviews] = useState<PerformanceReview[]>([]);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const photoInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    setBankAccounts([]);
    setDocuments([]);
    setPayslips([]);
    setSalaryHistory([]);
    setLoans([]);
    setAssets([]);
    setReviews([]);

    try {
      const record = id
        ? await employeeService.get(Number(id))
        : await employeeService.me();

      setEmployee(record);

      const employeeId = record.id;

      const self = !id || user?.employeeId === employeeId;

      const settled = await Promise.allSettled([
        self
          ? bankAccountService.mine()
          : bankAccountService.forEmployee(employeeId),

        self ? documentService.mine() : documentService.forEmployee(employeeId),

        self ? payrollService.mine() : payrollService.forEmployee(employeeId),

        self ? salaryService.mine() : salaryService.forEmployee(employeeId),

        self ? assetService.mine() : assetService.forEmployee(employeeId),

        self
          ? performanceService.mine()
          : performanceService.forEmployee(employeeId),

        self
          ? loanService.mine()
          : user?.role === "ADMIN" || user?.role === "HR"
            ? loanService
                .all()
                .then((rows) =>
                  rows.filter((row) => row.employeeId === employeeId),
                )
            : Promise.resolve([] as EmployeeLoan[]),
      ]);

      if (settled[0].status === "fulfilled") {
        setBankAccounts(settled[0].value);
      }

      if (settled[1].status === "fulfilled") {
        setDocuments(settled[1].value);
      }

      if (settled[2].status === "fulfilled") {
        setPayslips(settled[2].value);
      }

      if (settled[3].status === "fulfilled") {
        setSalaryHistory(settled[3].value);
      }

      if (settled[4].status === "fulfilled") {
        setAssets(settled[4].value);
      }

      if (settled[5].status === "fulfilled") {
        setReviews(settled[5].value);
      }

      if (settled[6].status === "fulfilled") {
        setLoans(settled[6].value);
      }
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setLoading(false);
    }
  }, [id, user?.employeeId, user?.role]);

  useEffect(() => {
    void load();
  }, [load]);

  const self = employee != null && (!id || user?.employeeId === employee.id);

  // Existing document APIs enforce employee ownership and company isolation.
  // Load the available document types only when the Documents tab is requested.
  useEffect(() => {
    if (activeTab !== "DOCUMENTS") return;
    let cancelled = false;
    void documentService
      .types()
      .then((types) => {
        if (!cancelled) {
          setDocumentTypes(types.filter((type) => type.status === "ACTIVE"));
        }
      })
      .catch((cause) => {
        if (!cancelled) setDocumentError(apiErrorMessage(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const uploadEmployeeDocument = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (!employee || !(self || canEdit)) return;
    setDocumentError("");
    setDocumentNotice("");
    const typeId = Number(selectedDocType);
    if (!typeId || !documentFile) {
      setDocumentError("Choose a document type and a file.");
      return;
    }
    // Match existing DocumentService restrictions; the backend validates again.
    if (
      documentFile.size > 1024 * 1024 ||
      documentFile.size === 0 ||
      !/\.(pdf|jpg|jpeg|png|doc|docx)$/i.test(documentFile.name)
    ) {
      setDocumentError("Select a PDF, JPG, PNG, DOC or DOCX file up to 1 MB.");
      return;
    }
    setDocumentBusy(true);
    try {
      await documentService.upload(employee.id, {
        documentTypeId: typeId,
        documentName: documentName.trim() || undefined,
        file: documentFile,
      });
      const updated = self
        ? await documentService.mine()
        : await documentService.forEmployee(employee.id);
      setDocuments(updated);
      setDocumentNotice("Document uploaded successfully.");
      setDocumentFile(null);
      setDocumentName("");
      setSelectedDocType("");
      if (documentFileInput.current) documentFileInput.current.value = "";
    } catch (cause) {
      setDocumentError(apiErrorMessage(cause));
    } finally {
      setDocumentBusy(false);
    }
  };

  const currentSalary = useMemo(() => {
    if (!salaryHistory.length) {
      return null;
    }

    const now = localToday();

    return (
      salaryHistory.find(
        (row) =>
          row.effectiveFrom <= now &&
          (!row.effectiveTo || row.effectiveTo >= now),
      ) ?? null
    );
  }, [salaryHistory]);

  const uploadPhoto = async (file?: File) => {
    if (!file || !employee) {
      return;
    }

    setUploading(true);
    setError("");

    try {
      await employeeService.uploadPhoto(employee.id, file);

      await load();
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setUploading(false);

      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }
    }
  };

  if (loading) {
    return <LoadingBlock label="Loading employee profile..." />;
  }

  if (!employee) {
    return <ErrorAlert message={error || "Employee profile was not found."} />;
  }

  return (
    <>
      <PageHeader
        title={id ? "Employee Profile" : "My Profile"}
        description="Employee information, payroll and HR details in a compact tab layout."
        actions={
          id && canEdit ? (
            <Link to={`/employees/${id}/edit`} className="btn-secondary">
              <Edit3 size={16} />
              Edit Employee
            </Link>
          ) : !id ? (
            <Link to="/profile/edit" className="btn-secondary">
              <Edit3 size={16} />
              Edit Profile
            </Link>
          ) : undefined
        }
      />

      <ErrorAlert message={error} />

      {/* -------------------------------------------------
          EMPLOYEE HEADER
      -------------------------------------------------- */}
      <section className="card overflow-hidden">
        <div className="bg-gradient-to-r from-slate-950 via-indigo-950 to-violet-900 px-6 py-6 text-white">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-full border-4 border-white/20 bg-slate-700 text-xl font-bold">
                  {employee.profilePhoto ? (
                    <img
                      src={employee.profilePhoto}
                      alt={employee.fullName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    employee.fullName.charAt(0).toUpperCase()
                  )}
                </div>

                {(self || canEdit) && (
                  <>
                    <button
                      type="button"
                      className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full bg-white text-slate-900 shadow"
                      disabled={uploading}
                      onClick={() => photoInputRef.current?.click()}
                      title="Change profile photo"
                    >
                      <Camera size={15} />
                    </button>

                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) =>
                        void uploadPhoto(event.target.files?.[0])
                      }
                    />
                  </>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-black">{employee.fullName}</h1>

                  <StatusBadge status={employee.employmentStatus} />
                </div>

                <p className="mt-1 text-sm text-white/75">
                  {employee.employeeCode}
                  {employee.employment?.designationName
                    ? ` · ${employee.employment.designationName}`
                    : ""}
                </p>

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-white/70">
                  <span className="flex items-center gap-1.5">
                    <Mail size={14} />
                    {employee.officialEmail}
                  </span>

                  {employee.phone && (
                    <span className="flex items-center gap-1.5">
                      <Phone size={14} />
                      {employee.phone}
                    </span>
                  )}

                  {employee.employment?.departmentName && (
                    <span className="flex items-center gap-1.5">
                      <Building2 size={14} />
                      {employee.employment.departmentName}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <HeaderStat
                label="Department"
                value={employee.employment?.departmentName || "—"}
              />

              <HeaderStat
                label="Job Role"
                value={employee.employment?.jobRoleName || "—"}
              />

              <HeaderStat
                label="Joined"
                value={shortDate(employee.employment?.joiningDate)}
              />
            </div>
          </div>
        </div>

        {/* -------------------------------------------------
            HORIZONTAL TABS
        -------------------------------------------------- */}
        <div className="overflow-x-auto border-b border-slate-200 dark:border-slate-800">
          <div className="flex min-w-max px-3">
            {tabs.map((tab) => {
              const selected = activeTab === tab.value;

              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setActiveTab(tab.value)}
                  className={`relative px-5 py-4 text-sm font-bold transition ${
                    selected
                      ? "text-violet-700 dark:text-violet-300"
                      : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {tab.label}

                  {selected && (
                    <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-violet-600" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------
          TAB CONTENT
      -------------------------------------------------- */}
      <div className="mt-6">
        {activeTab === "PERSONAL" && (
          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={UserRound}
              title="Personal Information"
              text="Basic identity and contact information."
            />

            <div className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
              <ProfileField
                label="Employee Code"
                value={employee.employeeCode}
              />
              <ProfileField label="First Name" value={employee.firstName} />
              <ProfileField label="Middle Name" value={employee.middleName} />
              <ProfileField label="Last Name" value={employee.lastName} />
              <ProfileField
                label="Official Email"
                value={employee.officialEmail}
              />
              <ProfileField
                label="Personal Email"
                value={employee.personalEmail}
              />
              <ProfileField label="Phone" value={employee.phone} />
              <ProfileField
                label="Alternate Phone"
                value={employee.alternatePhone}
              />
              <ProfileField
                label="Date of Birth"
                value={shortDate(employee.dateOfBirth)}
              />
              <ProfileField label="Gender" value={employee.gender} />
              <ProfileField
                label="Marital Status"
                value={employee.maritalStatus}
              />
              <ProfileField label="Blood Group" value={employee.bloodGroup} />
              <ProfileField label="Nationality" value={employee.nationality} />
            </div>

            <div className="mt-7 grid gap-5 xl:grid-cols-2">
              <CompactListCard
                title="Addresses"
                icon={MapPin}
                empty={employee.addresses.length === 0}
                emptyText="No addresses added."
              >
                {employee.addresses.map((address, index) => (
                  <div
                    key={address.id ?? `${address.addressType}-${index}`}
                    className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"
                  >
                    <p className="font-bold">
                      {address.addressType}
                      {address.primary ? " · Primary" : ""}
                    </p>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      {[
                        address.addressLine1,
                        address.addressLine2,
                        address.city,
                        address.state,
                        address.postalCode,
                        address.country,
                      ]
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </p>
                  </div>
                ))}
              </CompactListCard>

              <CompactListCard
                title="Emergency Contacts"
                icon={ShieldCheck}
                empty={employee.emergencyContacts.length === 0}
                emptyText="No emergency contacts added."
              >
                {employee.emergencyContacts.map((contact, index) => (
                  <div
                    key={contact.id ?? `${contact.phone}-${index}`}
                    className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"
                  >
                    <p className="font-bold">{contact.name}</p>

                    <p className="text-xs text-slate-500">
                      {contact.relationship || "Emergency Contact"}
                    </p>

                    <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                      <p>{contact.phone}</p>
                      <p>{contact.alternatePhone || "—"}</p>
                      <p>{contact.email || "—"}</p>
                    </div>
                  </div>
                ))}
              </CompactListCard>
            </div>
          </section>
        )}

        {activeTab === "WORK" && (
          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={BriefcaseBusiness}
              title="Work Information"
              text="Employment, reporting and organization details."
            />

            <div className="mt-5 grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
              <ProfileField
                label="Department"
                value={employee.employment?.departmentName}
              />
              <ProfileField
                label="Designation"
                value={employee.employment?.designationName}
              />
              <ProfileField
                label="Application Role"
                value={
                  employee.applicationRole || (self ? user?.role : undefined)
                }
              />
              <ProfileField
                label="Job Role"
                value={employee.employment?.jobRoleName}
              />
              <ProfileField
                label="Reporting Manager"
                value={employee.employment?.managerName}
              />
              <ProfileField
                label="Employment Type"
                value={employee.employment?.employmentType}
              />
              <ProfileField
                label="Joining Date"
                value={shortDate(employee.employment?.joiningDate)}
              />
              <ProfileField
                label="Confirmation Date"
                value={shortDate(employee.employment?.confirmationDate)}
              />
              <ProfileField
                label="Shift"
                value={employee.employment?.shiftName}
              />
              <ProfileField
                label="Work Location"
                value={employee.employment?.workLocation}
              />
              <ProfileField
                label="Work Mode"
                value={employee.employment?.workMode}
              />
              <ProfileField
                label="Probation"
                value={
                  employee.employment?.probationPeriod
                    ? `${employee.employment.probationPeriod} months`
                    : "—"
                }
              />
              <ProfileField
                label="Notice Period"
                value={
                  employee.employment?.noticePeriod
                    ? `${employee.employment.noticePeriod} days`
                    : "—"
                }
              />
            </div>

            <div className="mt-7 grid gap-5 xl:grid-cols-2">
              <DepartmentCard
                title="Additional Departments"
                values={
                  employee.additionalDepartments?.map(
                    (department) =>
                      `${department.departmentCode} - ${department.departmentName}`,
                  ) ?? []
                }
              />

              <DepartmentCard
                title="Managed Departments"
                values={
                  employee.managedDepartments?.map(
                    (department) =>
                      `${department.departmentCode} - ${department.departmentName}`,
                  ) ?? []
                }
              />
            </div>
          </section>
        )}

        {activeTab === "BANK" && (
          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={CreditCard}
              title="Bank Information"
              text="Salary payment accounts."
            />

            {bankAccounts.length === 0 ? (
              <EmptyBox text="No bank account details available." />
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {bankAccounts.map((account) => (
                  <article
                    key={account.id}
                    className="rounded-3xl border border-slate-200 p-5 dark:border-slate-700"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-black">{account.bankName}</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {account.primary
                            ? "Primary Salary Account"
                            : account.accountType}
                        </p>
                      </div>

                      {account.primary && (
                        <span className="badge bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200">
                          Primary
                        </span>
                      )}
                    </div>

                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <ProfileField
                        label="Account Holder"
                        value={account.accountHolderName}
                      />
                      <ProfileField
                        label="Account Number"
                        value={account.maskedAccountNumber}
                      />
                      <ProfileField label="IFSC" value={account.ifscCode} />
                      <ProfileField label="Branch" value={account.branchName} />
                      <ProfileField
                        label="Account Type"
                        value={account.accountType}
                      />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "PF_TAX" && (
          <div className="grid gap-6 xl:grid-cols-2">
            <EmployeePfProfileCard
              employeeId={employee.id}
              employeeName={employee.fullName}
              self={self}
            />

            <EmployeeTaxProfileCard
              employeeId={employee.id}
              employeeName={employee.fullName}
              self={self}
            />
          </div>
        )}

        {activeTab === "COMPENSATION" && (
          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={BadgeIndianRupee}
              title="Salary / Contract / Claims"
              text="Salary, contract, reimbursements and encashments in one compact employee payroll section."
            />

            <div className="mt-5">
              <EmployeeCompensationPanel
                employeeId={employee.id}
                employeeName={employee.fullName}
                employeeCode={employee.employeeCode}
                currentSalary={currentSalary}
              />
            </div>
          </section>
        )}

        {activeTab === "DOCUMENTS" && (
          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={FileText}
              title="Documents"
              text="PAN, Aadhaar, resume, bank proof and other employee documents."
            />

            {(self || canEdit) && (
              <form
                onSubmit={(event) => void uploadEmployeeDocument(event)}
                className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900/40"
              >
                <div className="flex items-center gap-2 font-bold">
                  <Upload size={17} /> Add Document
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  PDF, JPG, PNG, DOC or DOCX; maximum 1 MB. Files are private to
                  authorized users.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-sm font-semibold">
                    Document type
                    <select
                      className="input mt-1 w-full"
                      value={selectedDocType}
                      onChange={(event) =>
                        setSelectedDocType(event.target.value)
                      }
                      required
                    >
                      <option value="">Select type</option>
                      {documentTypes.map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm font-semibold">
                    Document name (optional)
                    <input
                      className="input mt-1 w-full"
                      maxLength={150}
                      value={documentName}
                      onChange={(event) => setDocumentName(event.target.value)}
                      placeholder="e.g. Updated resume"
                    />
                  </label>
                  <label className="block text-sm font-semibold sm:col-span-2">
                    Upload file
                    <span className="relative mt-1 flex min-h-[88px] items-center gap-3 rounded-xl border-2 border-dashed border-violet-300 bg-white px-4 py-3 transition hover:border-violet-500 dark:border-violet-700 dark:bg-slate-900">
                      <FileUp
                        size={26}
                        className="shrink-0 text-violet-600 dark:text-violet-300"
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block font-semibold">
                          {documentFile
                            ? documentFile.name
                            : "Choose file to upload"}
                        </span>
                        <span className="mt-1 block text-xs font-normal text-slate-500">
                          PDF, JPG, PNG, DOC, DOCX · Max 1 MB
                        </span>
                      </span>
                      <input
                        ref={documentFileInput}
                        type="file"
                        aria-label="Choose employee document to upload"
                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                        onChange={(event) =>
                          setDocumentFile(event.target.files?.[0] ?? null)
                        }
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        required
                      />
                    </span>
                  </label>
                </div>
                {documentError && (
                  <p role="alert" className="mt-3 text-sm text-rose-600">
                    {documentError}
                  </p>
                )}
                {documentNotice && (
                  <p role="status" className="mt-3 text-sm text-emerald-700">
                    {documentNotice}
                  </p>
                )}
                <button
                  type="submit"
                  className="btn-primary mt-4"
                  disabled={documentBusy || !documentTypes.length}
                >
                  <Upload size={16} />{" "}
                  {documentBusy ? "Uploading…" : "Upload Document"}
                </button>
              </form>
            )}

            {documents.length === 0 ? (
              <EmptyBox text="No employee documents available." />
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {documents.map((document) => (
                  <article
                    key={document.id}
                    className="rounded-3xl border border-slate-200 p-5 dark:border-slate-700"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-black">
                          {document.documentName || document.documentType}
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          {document.documentType}
                        </p>
                      </div>

                      <StatusBadge status={document.status} />
                    </div>

                    <div className="mt-4 space-y-2 text-sm text-slate-500">
                      <p>Number: {document.documentNumber || "—"}</p>

                      <p>Expiry: {shortDate(document.expiryDate)}</p>

                      <p>File: {document.fileName}</p>
                    </div>

                    <button
                      type="button"
                      className="btn-secondary mt-4 w-full justify-center"
                      onClick={() =>
                        void documentService.download(
                          document.id,
                          document.fileName,
                        )
                      }
                    >
                      <Download size={15} />
                      Download
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "PAYROLL" && (
          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={BadgeIndianRupee}
              title="Payslips"
              text="Recent payroll records and payslip PDFs."
            />

            {payslips.length === 0 ? (
              <EmptyBox text="No payslips available." />
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {payslips.slice(0, 9).map((record) => (
                  <article
                    key={record.id}
                    className="rounded-3xl border border-slate-200 p-5 dark:border-slate-700"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-black">{record.payMonth}</h3>

                      <StatusBadge status={record.paymentStatus} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <ProfileField
                        label="Gross"
                        value={money(record.grossSalary)}
                      />

                      <ProfileField
                        label="Deductions"
                        value={money(record.totalDeductions)}
                      />

                      <ProfileField
                        label="Net Pay"
                        value={money(record.netSalary)}
                      />

                      <ProfileField
                        label="CTC"
                        value={money(record.monthlyCtc)}
                      />
                    </div>

                    <button
                      type="button"
                      className="btn-secondary mt-4 w-full justify-center"
                      onClick={() =>
                        void payrollService.downloadPayslipPdf(
                          record.id,
                          `payslip-${record.employeeCode}-${record.payMonth.slice(
                            0,
                            7,
                          )}.pdf`,
                        )
                      }
                    >
                      <Download size={15} />
                      Download Payslip
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "LOANS" && (
          <section className="card p-5 sm:p-6">
            <SectionHeading
              icon={BadgeIndianRupee}
              title="Loans & Salary Advances"
              text="Frozen loan terms, fees, recovery progress and outstanding balances."
            />

            {loans.length === 0 ? (
              <EmptyBox text="No loan or salary-advance records available." />
            ) : (
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {loans.slice(0, 12).map((loan) => (
                  <article
                    key={loan.id}
                    className="rounded-3xl border border-slate-200 p-5 dark:border-slate-700"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-black">{loan.loanName}</h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {loan.loanType} · Policy V
                          {loan.policyVersionNo ?? "—"}
                        </p>
                      </div>
                      <StatusBadge status={loan.status} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <ProfileField
                        label="Principal"
                        value={money(loan.principalAmount)}
                      />
                      <ProfileField
                        label="EMI"
                        value={money(loan.monthlyDeduction)}
                      />
                      <ProfileField
                        label="Outstanding"
                        value={money(loan.remainingAmount)}
                      />
                      <ProfileField
                        label="Paid"
                        value={money(loan.paidAmount)}
                      />
                      <ProfileField
                        label="Total Fees"
                        value={money(loan.totalFeeAmount)}
                      />
                      <ProfileField
                        label="Upfront Fees"
                        value={money(loan.upfrontFeeAmount)}
                      />
                    </div>

                    <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                      <p>Service fee: {money(loan.serviceFeeAmount)}</p>
                      <p>Processing fee: {money(loan.processingFeeAmount)}</p>
                      {(loan.customFees ?? []).slice(0, 4).map((fee) => (
                        <p key={`${loan.id}-${fee.name}`}>
                          {fee.name}: {money(fee.calculatedAmount)} ·{" "}
                          {fee.recoveryType === "UPFRONT"
                            ? "Upfront"
                            : "In EMI"}
                        </p>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "MORE" && (
          <div className="grid gap-6 xl:grid-cols-2">
            <section className="card p-5 sm:p-6">
              <SectionHeading
                icon={Laptop}
                title="Assigned Assets"
                text="Current and previous company assets."
              />

              {assets.length === 0 ? (
                <EmptyBox text="No assigned assets available." />
              ) : (
                <div className="mt-5 space-y-3">
                  {assets.map((asset) => (
                    <div
                      key={asset.id}
                      className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-bold">{asset.assetName}</p>
                          <p className="text-xs text-slate-500">
                            {asset.assetCode}
                          </p>
                        </div>

                        <span className="text-xs font-bold">
                          {asset.active ? "Assigned" : "Returned"}
                        </span>
                      </div>

                      <p className="mt-3 text-sm text-slate-500">
                        Assigned: {shortDate(asset.assignedDate)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card p-5 sm:p-6">
              <SectionHeading
                icon={Star}
                title="Performance"
                text="Recent performance reviews."
              />

              {reviews.length === 0 ? (
                <EmptyBox text="No performance reviews available." />
              ) : (
                <div className="mt-5 space-y-3">
                  {reviews.slice(0, 6).map((review) => (
                    <div
                      key={review.id}
                      className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-bold">{review.reviewPeriod}</p>
                          <p className="text-xs text-slate-500">
                            Reviewer: {review.reviewerName}
                          </p>
                        </div>

                        <StatusBadge status={review.status} />
                      </div>

                      <p className="mt-3 text-sm">
                        Rating: {review.rating ?? "—"}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {review.comments || review.goals || "—"}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  );
}

function HeaderStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-[110px] rounded-2xl bg-white/10 px-4 py-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
        {label}
      </p>

      <p className="mt-1 text-sm font-black">{value}</p>
    </div>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof UserRound;
  title: string;
  text: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-950/40">
        <Icon size={17} />
      </div>

      <div>
        <h2 className="font-black">{title}</h2>

        <p className="mt-0.5 text-xs text-slate-500">{text}</p>
      </div>
    </div>
  );
}

function ProfileField({ label, value }: { label: string; value: unknown }) {
  const resolved = value == null || value === "" ? "—" : String(value);

  return (
    <div>
      <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">
        {label}
      </p>

      <p className="mt-1.5 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">
        {resolved}
      </p>
    </div>
  );
}

function CompactListCard({
  title,
  icon: Icon,
  empty,
  emptyText,
  children,
}: {
  title: string;
  icon: typeof UserRound;
  empty: boolean;
  emptyText: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 p-5 dark:border-slate-700">
      <div className="flex items-center gap-2">
        <Icon size={16} className="text-violet-600" />

        <h3 className="font-black">{title}</h3>
      </div>

      {empty ? (
        <p className="mt-4 text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="mt-4 grid gap-3 md:grid-cols-2">{children}</div>
      )}
    </div>
  );
}

function DepartmentCard({
  title,
  values,
}: {
  title: string;
  values: string[];
}) {
  return (
    <div className="rounded-3xl border border-slate-200 p-5 dark:border-slate-700">
      <h3 className="font-black">{title}</h3>

      <div className="mt-4 flex flex-wrap gap-2">
        {values.length ? (
          values.map((value) => (
            <span
              key={value}
              className="badge bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-200"
            >
              {value}
            </span>
          ))
        ) : (
          <span className="text-sm text-slate-500">None</span>
        )}
      </div>
    </div>
  );
}

function EmptyBox({ text }: { text: string }) {
  return (
    <div className="mt-5 rounded-3xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
      {text}
    </div>
  );
}
