import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  BadgeIndianRupee,
  CheckCircle2,
  Download,
  FileText,
  FileUp,
  Landmark,
  MapPin,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { ErrorAlert, LoadingBlock } from "../components/Feedback";
import { ActionDialog } from "../components/ActionDialog";

import { PageHeader } from "../components/PageHeader";

import { useAuth } from "../context/AuthContext";
import { useSelectedCompany } from "../context/SelectedCompany";

import { apiErrorMessage } from "../services/api";

import { bankAccountService } from "../services/bankAccountService";

import { departmentService } from "../services/departmentService";

import { designationService } from "../services/designationService";

import { employeeService } from "../services/employeeService";
import {
  employeeDraftService,
  type EmployeeDraft,
} from "../services/employeeDraftService";
import { employeeCodeService } from "../services/employeeCodeService";

import { documentService } from "../services/documentService";

import { employeeLevelService } from "../services/employeeLevelService";

import { shiftService } from "../services/shiftService";

import { statutoryService } from "../services/statutoryService";

import { taxService } from "../services/taxService";

import { salaryService } from "../services/salaryService";
import { CustomPayrollComponentManager } from "../components/CustomPayrollComponentManager";

import {
  contractService,
  type ContractPayload,
} from "../services/contractService";

import type {
  Address,
  BankAccount,
  Department,
  Designation,
  DocumentType,
  EmergencyContact,
  Employee,
  EmployeeCreatePayload,
  EmployeeDocument,
  EmployeeLevel,
  EmployeeContract,
  EmployeeTaxProfile,
  TaxConfiguration,
  ManagerOption,
  Role,
  SalaryComponent,
  SalaryStructure,
  StatutoryRule,
  Shift,
} from "../types";

/**
 * Local YYYY-MM-DD.
 */
function todayValue() {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(now.getMonth() + 1).padStart(2, "0");

  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

const today = todayValue();

// Validate email format independently from browser validation of hidden tabs.
function isValidEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function createEmptyForm(): EmployeeCreatePayload {
  return {
    employeeCode: "",

    firstName: "",

    middleName: "",

    lastName: "",

    officialEmail: "",

    personalEmail: "",

    phone: "",

    alternatePhone: "",

    dateOfBirth: "",

    gender: "",

    maritalStatus: "",

    bloodGroup: "",

    nationality: "India",

    role: "EMPLOYEE",

    managedDepartmentIds: [],

    additionalDepartmentIds: [],

    employment: {
      departmentId: null,

      designationId: null,

      levelId: null,

      managerId: null,

      shiftId: null,

      employmentType: "FULL_TIME",

      joiningDate: today,

      confirmationDate: "",

      workLocation: "Bengaluru",

      workMode: "OFFICE",

      probationPeriod: 6,

      noticePeriod: 60,
    },

    addresses: [
      {
        addressType: "CURRENT",

        addressLine1: "",

        addressLine2: "",

        city: "",

        state: "",

        postalCode: "",

        country: "India",

        primary: true,
      },

      {
        addressType: "PERMANENT",

        addressLine1: "",

        addressLine2: "",

        city: "",

        state: "",

        postalCode: "",

        country: "India",

        primary: false,
      },
    ],

    emergencyContacts: [
      {
        name: "",

        relationship: "",

        phone: "",

        alternatePhone: "",

        email: "",
      },
    ],
  };
}

interface PendingBankAccount {
  key: string;
  accountHolderName: string;
  // When false, display the current employee name; when true, preserve user's edit.
  accountHolderNameEdited?: boolean;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  accountType: string;
  primary: boolean;
}

interface PendingStatutoryDetails {
  pfApplicable: boolean;
  uan: string;
  pfMemberId: string;
  pfJoiningDate: string;
  pfContributionBasis: string;
  higherWagePf: boolean;
  epsApplicable: boolean;
  epsNumber: string;
  epsJoiningDate: string;
  esiApplicable: boolean;
  esiIpNumber: string;
  esiJoiningDate: string;
  professionalTaxApplicable: boolean;
  professionalTaxStateCode: string;
  kycStatus: string;
  effectiveFrom: string;
}

const PROFESSIONAL_TAX_STATE_OPTIONS = [
  { value: "", label: "Select state" },
  { value: "AP", label: "Andhra Pradesh" },
  { value: "AR", label: "Arunachal Pradesh" },
  { value: "AS", label: "Assam" },
  { value: "BR", label: "Bihar" },
  { value: "CG", label: "Chhattisgarh" },
  { value: "GA", label: "Goa" },
  { value: "GJ", label: "Gujarat" },
  { value: "HR", label: "Haryana" },
  { value: "HP", label: "Himachal Pradesh" },
  { value: "JH", label: "Jharkhand" },
  { value: "KA", label: "Karnataka" },
  { value: "KL", label: "Kerala" },
  { value: "MP", label: "Madhya Pradesh" },
  { value: "MH", label: "Maharashtra" },
  { value: "MN", label: "Manipur" },
  { value: "ML", label: "Meghalaya" },
  { value: "MZ", label: "Mizoram" },
  { value: "NL", label: "Nagaland" },
  { value: "OD", label: "Odisha" },
  { value: "PB", label: "Punjab" },
  { value: "RJ", label: "Rajasthan" },
  { value: "SK", label: "Sikkim" },
  { value: "TN", label: "Tamil Nadu" },
  { value: "TS", label: "Telangana" },
  { value: "TR", label: "Tripura" },
  { value: "UP", label: "Uttar Pradesh" },
  { value: "UK", label: "Uttarakhand" },
  { value: "WB", label: "West Bengal" },
  { value: "AN", label: "Andaman and Nicobar Islands" },
  { value: "CH", label: "Chandigarh" },
  { value: "DH", label: "Dadra and Nagar Haveli and Daman and Diu" },
  { value: "DL", label: "Delhi" },
  { value: "JK", label: "Jammu and Kashmir" },
  { value: "LA", label: "Ladakh" },
  { value: "LD", label: "Lakshadweep" },
  { value: "PY", label: "Puducherry" },
];

function emptyStatutoryDetails(): PendingStatutoryDetails {
  return {
    pfApplicable: false,
    uan: "",
    pfMemberId: "",
    pfJoiningDate: "",
    pfContributionBasis: "STATUTORY_CEILING",
    higherWagePf: false,
    epsApplicable: false,
    epsNumber: "",
    epsJoiningDate: "",
    esiApplicable: false,
    esiIpNumber: "",
    esiJoiningDate: "",
    professionalTaxApplicable: false,
    professionalTaxStateCode: "",
    kycStatus: "PENDING",
    effectiveFrom: todayValue(),
  };
}

const DOCUMENT_ROWS = [
  { code: "AADHAAR", name: "Aadhaar Card" },
  { code: "PAN", name: "PAN Card" },
  { code: "VOTER_ID", name: "Voter ID" },
  { code: "DRIVING_LICENSE", name: "Driving Licence" },
  { code: "CLASS_10", name: "10th Marksheet" },
  { code: "CLASS_12", name: "12th Marksheet" },
  { code: "GRADUATION", name: "Graduation Certificate" },
  { code: "RESUME", name: "Resume" },
] as const;
const DOCUMENT_MAX_BYTES = 1024 * 1024;
const DOCUMENT_EXTENSIONS = /\.(jpe?g|png|pdf|docx?)$/i;

interface PendingDocument {
  key: string;
  documentTypeId: number | null;
  documentName: string;
  documentNumber: string;
  expiryDate: string;
  file: File | null;
}

function clientKey(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function employeeNameForBank(form: EmployeeCreatePayload): string {
  return [form.firstName, form.middleName, form.lastName]
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

function emptyBankAccount(primary = false): PendingBankAccount {
  return {
    key: clientKey("bank"),
    accountHolderName: "",
    accountHolderNameEdited: false,
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    branchName: "",
    accountType: "SAVINGS",
    primary,
  };
}

function emptyDocument(
  name = "",
  documentTypeId: number | null = null,
): PendingDocument {
  return {
    key: clientKey("document"),
    documentTypeId,
    documentName: name,
    documentNumber: "",
    expiryDate: "",
    file: null,
  };
}

type EmployeeFormTab =
  | "PERSONAL"
  | "CONTACT"
  | "WORK"
  | "BANK"
  | "PF_TAX"
  | "SALARY"
  | "PREVIOUS_TAX"
  | "DOCUMENTS";

const employeeFormTabs: Array<{ value: EmployeeFormTab; label: string }> = [
  { value: "PERSONAL", label: "Personal Info" },
  { value: "CONTACT", label: "Contact Info" },
  { value: "WORK", label: "Work Info" },
  { value: "BANK", label: "Bank Info" },
  { value: "PF_TAX", label: "PF / ESI / PT" },
  { value: "SALARY", label: "Salary & CTC" },
  { value: "PREVIOUS_TAX", label: "Previous Income" },
  { value: "DOCUMENTS", label: "Documents" },
];

export default function EmployeeFormPage() {
  const { id } = useParams();

  const { user, accountScope } = useAuth();
  const selectedCompany = useSelectedCompany();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const editing = Boolean(id);

  /*
   * Payroll -> Contracts uses this same screen in a focused mode.
   *
   * In that mode only Salary & Contract is rendered and Save/Cancel return
   * to Payroll -> Contracts instead of the employee profile.
   */
  const payrollContractMode = searchParams.get("mode") === "payroll-contract";

  const returnTo = searchParams.get("returnTo") || "/contracts";

  const requestedContractIdRaw = searchParams.get("contractId");

  const requestedContractId =
    requestedContractIdRaw && Number.isFinite(Number(requestedContractIdRaw))
      ? Number(requestedContractIdRaw)
      : null;

  /*
   * Normal employee create/edit uses one horizontal section navigator and
   * renders only the selected section. Payroll contract mode intentionally
   * bypasses the navigator and renders only Salary & CTC / Contract.
   */
  const renderAllSections = !payrollContractMode;

  const initialTab = (() => {
    const requested = searchParams.get("tab")?.trim().toUpperCase();
    if (requested === "SALARY" || requested === "SALARY_CONTRACT")
      return "SALARY" as EmployeeFormTab;
    if (requested === "CONTACT") return "CONTACT" as EmployeeFormTab;
    if (requested === "WORK") return "WORK" as EmployeeFormTab;
    if (requested === "BANK") return "BANK" as EmployeeFormTab;
    if (requested === "PF_TAX" || requested === "PF")
      return "PF_TAX" as EmployeeFormTab;
    if (requested === "PREVIOUS_TAX") return "PREVIOUS_TAX" as EmployeeFormTab;
    if (requested === "DOCUMENTS") return "DOCUMENTS" as EmployeeFormTab;
    return "PERSONAL" as EmployeeFormTab;
  })();

  const [activeTab, setActiveTab] = useState<EmployeeFormTab>(
    payrollContractMode ? "SALARY" : initialTab,
  );

  useEffect(() => {
    if (payrollContractMode) {
      setActiveTab("SALARY");
      return;
    }

    const requested = searchParams.get("tab")?.trim().toUpperCase();
    if (requested === "SALARY" || requested === "SALARY_CONTRACT")
      setActiveTab("SALARY");
    else if (requested === "CONTACT") setActiveTab("CONTACT");
    else if (requested === "WORK") setActiveTab("WORK");
    else if (requested === "BANK") setActiveTab("BANK");
    else if (requested === "PF_TAX" || requested === "PF")
      setActiveTab("PF_TAX");
    else if (requested === "PREVIOUS_TAX") setActiveTab("PREVIOUS_TAX");
    else if (requested === "DOCUMENTS") setActiveTab("DOCUMENTS");
    else setActiveTab("PERSONAL");
  }, [payrollContractMode, searchParams]);

  /*
   * Payroll contract editing is explicitly a historical-payroll maintenance
   * workflow, so historical effective dates are allowed there. The env flag
   * also keeps the same behavior available in the Test Data environment.
   */
  // Test/backdated editing is ON by default in this project.
  // Set VITE_TEST_DATA_MODE=false in a production frontend build to restore
  // forward-only salary revision validation. Payroll -> Contracts edit also
  // always permits historical effective dates.
  const testDataMode =
    payrollContractMode || import.meta.env.VITE_TEST_DATA_MODE !== "false";

  const activeMembership = accountScope?.companies.find(
    (c) =>
      c.status === "ACTIVE" &&
      (!selectedCompany || c.slug === selectedCompany.slug),
  );
  const effectiveRole =
    accountScope?.platformAdmin && selectedCompany
      ? "ADMIN"
      : (activeMembership?.role ?? user?.role);
  const canManageSensitive =
    effectiveRole === "ADMIN" || effectiveRole === "HR";
  const canEditStatutorySensitive = canManageSensitive;

  const [form, setForm] = useState<EmployeeCreatePayload>(createEmptyForm);
  const [employeeCodeMessage, setEmployeeCodeMessage] = useState("");

  const [draftId, setDraftId] = useState<string | null>(
    searchParams.get("draft"),
  );
  const [completedDraftTabs, setCompletedDraftTabs] = useState<string[]>([]);
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftMessage, setDraftMessage] = useState("");

  const [departments, setDepartments] = useState<Department[]>([]);

  const [designations, setDesignations] = useState<Designation[]>([]);

  const [shifts, setShifts] = useState<Shift[]>([]);

  const [managers, setManagers] = useState<ManagerOption[]>([]);

  const [currentUserProfile, setCurrentUserProfile] = useState<Employee | null>(
    null,
  );

  const [levels, setLevels] = useState<EmployeeLevel[]>([]);

  const [error, setError] = useState("");

  const [loading, setLoading] = useState(true);

  const [saving, setSaving] = useState(false);

  const [created, setCreated] = useState(false);

  const [createdTemporaryPassword, setCreatedTemporaryPassword] = useState("");

  const [postCreateWarning, setPostCreateWarning] = useState("");

  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);

  const [pendingBankAccounts, setPendingBankAccounts] = useState<
    PendingBankAccount[]
  >([emptyBankAccount(true)]);

  // Suggested account holder tracks name changes until the user edits this field.
  const suggestedBankHolderName = employeeNameForBank(form);
  const bankHolderName = (account: PendingBankAccount): string =>
    account.accountHolderNameEdited
      ? account.accountHolderName
      : suggestedBankHolderName;

  const [statutoryDetails, setStatutoryDetails] =
    useState<PendingStatutoryDetails>(emptyStatutoryDetails);

  const [taxConfiguration, setTaxConfiguration] =
    useState<TaxConfiguration | null>(null);
  const [employeeTaxProfile, setEmployeeTaxProfile] =
    useState<EmployeeTaxProfile | null>(null);
  const [selectedTaxRegimeId, setSelectedTaxRegimeId] = useState<number>(0);
  const [previousEmployerIncome, setPreviousEmployerIncome] = useState("");
  const [previousEmployerTds, setPreviousEmployerTds] = useState("");
  const [otherTaxableIncome, setOtherTaxableIncome] = useState("");

  const [statutoryRules, setStatutoryRules] = useState<StatutoryRule[]>([]);

  const [salaryComponents, setSalaryComponents] = useState<SalaryComponent[]>(
    [],
  );
  const [payrollCreateKind, setPayrollCreateKind] = useState<
    "ALLOWANCE" | "DEDUCTION" | null
  >(null);
  const [payrollSyncNotice, setPayrollSyncNotice] = useState("");

  const refreshPayrollComponents = async () => {
    const rows = await salaryService.components();
    setSalaryComponents(
      rows.filter(
        (item) =>
          item.status === "ACTIVE" &&
          !item.systemManaged &&
          item.scheduleType !== "ONE_TIME",
      ),
    );
  };
  const [salaryHistory, setSalaryHistory] = useState<SalaryStructure[]>([]);
  const salarySetupEnabled = true;
  const [salaryDirty, setSalaryDirty] = useState(!editing);
  const [salaryEffectiveFrom, setSalaryEffectiveFrom] = useState(todayValue());
  const [salaryBasic, setSalaryBasic] = useState("");
  const [salaryCurrency, setSalaryCurrency] = useState("INR");
  const [salaryPayFrequency, setSalaryPayFrequency] = useState("MONTHLY");
  const [salaryComponentValues, setSalaryComponentValues] = useState<
    Record<number, string>
  >({});

  const [employeeContracts, setEmployeeContracts] = useState<
    EmployeeContract[]
  >([]);
  const [contractSetupEnabled, setContractSetupEnabled] = useState(!editing);
  const [editingContractId, setEditingContractId] = useState<number | null>(
    null,
  );
  const [contractType, setContractType] = useState("PERMANENT");
  const [contractWageType, setContractWageType] = useState<
    "MONTHLY" | "DAILY" | "HOURLY"
  >("MONTHLY");
  const [contractDailyCalculationMethod, setContractDailyCalculationMethod] =
    useState<"WORKING_DAYS" | "CALENDAR_DAYS" | "FIXED_30">("WORKING_DAYS");
  const [contractWorkingDaysPerMonth, setContractWorkingDaysPerMonth] =
    useState("26");
  const [contractHoursPerDay, setContractHoursPerDay] = useState("8");
  const [contractStartDate, setContractStartDate] = useState(todayValue());
  const [contractEndDate, setContractEndDate] = useState("");
  const [contractStatus, setContractStatus] = useState("ACTIVE");
  const [contractNotes, setContractNotes] = useState("");
  const [contractFile, setContractFile] = useState<File | null>(null);
  const [contractActionBusy, setContractActionBusy] = useState(false);

  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);

  const [employeeDocuments, setEmployeeDocuments] = useState<
    EmployeeDocument[]
  >([]);

  const [customDocumentName, setCustomDocumentName] = useState("");
  const [customDocumentCategory, setCustomDocumentCategory] =
    useState("MARKSHEET");
  const [pendingDocuments, setPendingDocuments] = useState<PendingDocument[]>([
    emptyDocument(),
  ]);

  const [bankToDelete, setBankToDelete] = useState<BankAccount | null>(null);

  const [documentToDelete, setDocumentToDelete] =
    useState<EmployeeDocument | null>(null);

  const [contractToDelete, setContractToDelete] =
    useState<EmployeeContract | null>(null);

  const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);

  const [deletingAttachment, setDeletingAttachment] = useState(false);

  /**
   * Role options depend on signed-in creator.
   */
  const roleOptions = useMemo(() => {
    const options: { value: Role; label: string }[] = [
      { value: "EMPLOYEE", label: "Employee" },
    ];

    if (effectiveRole === "ADMIN" || effectiveRole === "HR") {
      options.push(
        { value: "MANAGER", label: "Manager" },
        { value: "HR", label: "HR" },
      );
    }

    if (effectiveRole === "ADMIN") {
      options.push({ value: "ADMIN", label: "Admin" });
    }

    return options;
  }, [effectiveRole]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);

      setError("");

      try {
        const [
          departmentList,
          designationList,
          shiftList,
          managerList,
          levelList,
          typeList,
        ] = await Promise.all([
          payrollContractMode ? Promise.resolve([]) : departmentService.list(),

          payrollContractMode ? Promise.resolve([]) : designationService.list(),

          payrollContractMode ? Promise.resolve([]) : shiftService.list(),

          payrollContractMode
            ? Promise.resolve([])
            : employeeService.managers(),

          payrollContractMode
            ? Promise.resolve([])
            : employeeLevelService.active(),

          payrollContractMode ? Promise.resolve([]) : documentService.types(),
        ]);

        if (!active) {
          return;
        }

        setDepartments(departmentList);

        setDesignations(designationList);

        setShifts(shiftList);

        setManagers(managerList);

        setLevels(levelList);

        setDocumentTypes(typeList);

        if (user?.role === "MANAGER") {
          const profile = await employeeService.me();

          if (!active) {
            return;
          }

          setCurrentUserProfile(profile);
        }

        if (id) {
          const employee = await employeeService.get(Number(id));

          if (!active) {
            return;
          }

          setForm(mapEmployeeToForm(employee));

          if (canManageSensitive) {
            const employeeId = Number(id);

            const [
              existingBanks,
              existingDocuments,
              existingStatutory,
              editableStatutory,
            ] = await Promise.all([
              payrollContractMode
                ? Promise.resolve([])
                : bankAccountService.forEmployee(employeeId),
              payrollContractMode
                ? Promise.resolve([])
                : documentService.forEmployee(employeeId),
              statutoryService.forEmployee(employeeId),
              canEditStatutorySensitive && !payrollContractMode
                ? statutoryService.forEmployeeEdit(employeeId, todayValue())
                : Promise.resolve(null),
            ]);

            if (!active) {
              return;
            }

            setBankAccounts(existingBanks);

            setPendingBankAccounts([
              emptyBankAccount(existingBanks.length === 0),
            ]);

            setEmployeeDocuments(existingDocuments);

            const todayDate = todayValue();

            const currentFromHistory =
              existingStatutory.find(
                (item) =>
                  item.active &&
                  item.effectiveFrom <= todayDate &&
                  (!item.effectiveTo || item.effectiveTo >= todayDate),
              ) ??
              existingStatutory.find((item) => item.active) ??
              existingStatutory[0] ??
              null;

            const source = editableStatutory ?? currentFromHistory;

            if (source) {
              setStatutoryDetails({
                pfApplicable: source.pfApplicable,
                uan: editableStatutory?.uan ?? "",
                pfMemberId: editableStatutory?.pfMemberId ?? "",
                pfJoiningDate: source.pfJoiningDate ?? "",
                pfContributionBasis:
                  source.pfContributionBasis ?? "STATUTORY_CEILING",
                higherWagePf: source.higherWagePf ?? false,
                epsApplicable: source.epsApplicable,
                epsNumber: editableStatutory?.epsNumber ?? "",
                epsJoiningDate: source.epsJoiningDate ?? "",
                esiApplicable: source.esiApplicable,
                esiIpNumber: editableStatutory?.esiIpNumber ?? "",
                esiJoiningDate: source.esiJoiningDate ?? "",
                professionalTaxApplicable: source.professionalTaxApplicable,
                professionalTaxStateCode: source.professionalTaxStateCode ?? "",
                kycStatus: source.kycStatus ?? "PENDING",
                effectiveFrom: source.effectiveFrom || todayValue(),
              });
            } else {
              setStatutoryDetails(emptyStatutoryDetails());
            }
          }
        }
      } catch (exception) {
        if (active) {
          setError(apiErrorMessage(exception));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [
    id,
    canManageSensitive,
    canEditStatutorySensitive,
    user?.role,
    payrollContractMode,
  ]);

  useEffect(() => {
    if (!canManageSensitive || payrollContractMode) return;

    let active = true;

    const loadTaxSetup = async () => {
      try {
        const config = await taxService.configuration();
        if (!active) return;

        setTaxConfiguration(config);

        if (id) {
          const profile = await taxService.employeeProfile(
            Number(id),
            config.taxYear,
          );
          if (!active) return;

          setEmployeeTaxProfile(profile);
          setSelectedTaxRegimeId(profile.regimeId);
          setPreviousEmployerIncome(
            String(profile.previousEmployerIncome ?? 0),
          );
          setPreviousEmployerTds(String(profile.previousEmployerTds ?? 0));
          setOtherTaxableIncome(String(profile.otherIncome ?? 0));
        } else {
          const defaultRegime =
            config.regimes.find(
              (regime) =>
                regime.defaultRegime &&
                regime.status.toUpperCase() === "ACTIVE",
            ) ??
            config.regimes.find(
              (regime) => regime.status.toUpperCase() === "ACTIVE",
            );

          setSelectedTaxRegimeId(defaultRegime?.id ?? 0);
        }
      } catch {
        if (active) {
          setTaxConfiguration(null);
          setSelectedTaxRegimeId(0);
        }
      }
    };

    void loadTaxSetup();

    return () => {
      active = false;
    };
  }, [id, canManageSensitive, payrollContractMode, requestedContractId]);

  useEffect(() => {
    // Personal/Work tabs must not fail because sensitive payroll setup is unavailable.
    if (!canManageSensitive || (activeTab !== "SALARY" && !payrollContractMode))
      return;
    let active = true;
    const loadSalarySetup = async () => {
      try {
        const [components, rules] = await Promise.all([
          salaryService.components(),
          statutoryService.rules(),
        ]);
        if (!active) return;
        setStatutoryRules(rules);
        const usableComponents = components.filter(
          (component) =>
            component.status === "ACTIVE" &&
            !component.systemManaged &&
            component.scheduleType !== "ONE_TIME",
        );
        setSalaryComponents(usableComponents);
        if (!id) {
          /*
           * Keep a new employee's salary structure clean.
           *
           * Active allowance/deduction masters are available in the
           * "+ Add ..." dropdowns below, but they are not automatically
           * attached to every employee.
           */
          setSalaryComponentValues({});
        }

        if (id) {
          const [history, contracts] = await Promise.all([
            salaryService.forEmployee(Number(id)),
            contractService.forEmployee(Number(id)),
          ]);
          if (!active) return;
          setSalaryHistory(history);
          setEmployeeContracts(contracts);

          /*
           * When Payroll -> Contracts opens this editor, load the exact
           * selected contract and show the salary revision that covers the
           * contract start date. Normal employee editing still starts with
           * today's active salary revision.
           */
          const selectedContract =
            payrollContractMode && requestedContractId
              ? (contracts.find(
                  (contract) => contract.id === requestedContractId,
                ) ?? null)
              : null;

          if (selectedContract) {
            setEditingContractId(selectedContract.id);
            setContractType(selectedContract.contractType || "PERMANENT");
            setContractWageType(
              (selectedContract.wageType || "MONTHLY") as
                "MONTHLY" | "DAILY" | "HOURLY",
            );
            setContractDailyCalculationMethod(
              (selectedContract.dailyCalculationMethod || "WORKING_DAYS") as
                "WORKING_DAYS" | "CALENDAR_DAYS" | "FIXED_30",
            );
            setContractWorkingDaysPerMonth(
              String(selectedContract.workingDaysPerMonth ?? 26),
            );
            setContractHoursPerDay(String(selectedContract.hoursPerDay ?? 8));
            setContractStartDate(selectedContract.startDate);
            setContractEndDate(selectedContract.endDate ?? "");
            setContractStatus(selectedContract.status || "ACTIVE");
            setContractNotes(selectedContract.notes ?? "");
            setContractSetupEnabled(true);
          }

          const salaryReferenceDate =
            selectedContract?.startDate ?? todayValue();

          const current =
            history.find(
              (row) =>
                row.effectiveFrom <= salaryReferenceDate &&
                (!row.effectiveTo || row.effectiveTo >= salaryReferenceDate),
            ) ?? history[0];

          if (current) {
            setSalaryBasic(String(current.basicSalary));
            setSalaryEffectiveFrom(current.effectiveFrom);
            setSalaryCurrency(current.currency || "INR");
            setSalaryPayFrequency(current.payFrequency || "MONTHLY");

            const values: Record<number, string> = {};

            current.items.forEach((item) => {
              const component = usableComponents.find(
                (candidate) => candidate.id === item.componentId,
              );

              if (component?.calculationType === "CONDITIONAL") {
                if (component.defaultPercentage != null) {
                  values[item.componentId] = String(
                    component.defaultPercentage,
                  );
                } else if (component.fixedAmount != null) {
                  values[item.componentId] = String(component.fixedAmount);
                } else {
                  values[item.componentId] =
                    item.percentage != null
                      ? String(item.percentage)
                      : String(item.amount ?? 0);
                }
              } else {
                values[item.componentId] =
                  item.percentage != null
                    ? String(item.percentage)
                    : String(item.amount ?? 0);
              }
            });

            setSalaryComponentValues(values);
            setSalaryDirty(false);
          } else {
            /*
             * No salary covers the selected historical contract.
             * Pre-fill Effective From with the contract start so HR/Admin can
             * create the missing historical salary revision directly.
             */
            if (selectedContract) {
              setSalaryEffectiveFrom(selectedContract.startDate);
            }

            setSalaryDirty(true);
          }
        }
      } catch (exception) {
        if (active) setError(apiErrorMessage(exception));
      }
    };
    void loadSalarySetup();
    return () => {
      active = false;
    };
  }, [id, canManageSensitive, activeTab, payrollContractMode]);

  useEffect(() => {
    if (!editingContractId && !editing && form.employment.joiningDate) {
      setContractStartDate(form.employment.joiningDate);
    }
  }, [editing, editingContractId, form.employment.joiningDate]);

  const updateSalaryComponentValues: React.Dispatch<
    React.SetStateAction<Record<number, string>>
  > = (action) => {
    setSalaryDirty(true);
    setSalaryComponentValues(action);
  };

  const currentSalary = useMemo(() => {
    const referenceDate =
      payrollContractMode && contractStartDate
        ? contractStartDate
        : todayValue();

    return (
      salaryHistory.find(
        (row) =>
          row.effectiveFrom <= referenceDate &&
          (!row.effectiveTo || row.effectiveTo >= referenceDate),
      ) ??
      salaryHistory[0] ??
      null
    );
  }, [salaryHistory, payrollContractMode, contractStartDate]);

  const applicableSalaryComponents = useMemo(() => {
    const employeeId = id ? Number(id) : null;
    const departmentId = form.employment.departmentId;
    const designationId = form.employment.designationId;
    const workLocation =
      form.employment.workLocation?.trim().toLowerCase() ?? "";
    const employmentType =
      form.employment.employmentType?.trim().toLowerCase() ?? "";

    const matchesScope = (scope: SalaryComponent["scopes"][number]) => {
      const value = String(scope.scopeValue ?? "").trim();
      switch (scope.scopeType.toUpperCase()) {
        case "EMPLOYEE":
          return employeeId != null && value === String(employeeId);
        case "DEPARTMENT":
          return departmentId != null && value === String(departmentId);
        case "DESIGNATION":
          return designationId != null && value === String(designationId);
        case "LOCATION":
          return Boolean(workLocation) && value.toLowerCase() === workLocation;
        case "EMPLOYMENT_TYPE":
          return (
            Boolean(employmentType) && value.toLowerCase() === employmentType
          );
        default:
          return false;
      }
    };

    return salaryComponents.filter((component) => {
      const scopes = component.scopes ?? [];
      if (scopes.some((scope) => !scope.include && matchesScope(scope))) {
        return false;
      }
      if (component.applyToAllEmployees) return true;
      return scopes.some((scope) => scope.include && matchesScope(scope));
    });
  }, [
    form.employment.departmentId,
    form.employment.designationId,
    form.employment.employmentType,
    form.employment.workLocation,
    id,
    salaryComponents,
  ]);

  const salaryPreview = useMemo(() => {
    const basic = Number(salaryBasic || 0);
    let earnings = 0;
    let deductions = 0;
    let employer = 0;

    const applyAmount = (component: SalaryComponent, amount: number) => {
      if (component.componentType === "EARNING") earnings += amount;
      else if (component.componentType === "DEDUCTION") deductions += amount;
      else employer += amount;
    };

    // First resolve normal fixed/percentage items. Conditional bands are evaluated after
    // the base gross is known so HRA/deduction thresholds preview the same way as backend.
    applicableSalaryComponents
      .filter((component) => component.calculationType !== "CONDITIONAL")
      .forEach((component) => {
        const raw = salaryComponentValues[component.id];
        if (raw == null || raw === "") return;
        const entered = Number(raw);
        if (!Number.isFinite(entered) || entered < 0) return;
        const base =
          component.calculationBase === "GROSS" ? basic + earnings : basic;
        const amount =
          component.calculationType === "PERCENTAGE"
            ? (base * entered) / 100
            : entered;
        applyAmount(component, amount);
      });

    const grossBeforeConditional = basic + earnings;
    applicableSalaryComponents
      .filter((component) => component.calculationType === "CONDITIONAL")
      .forEach((component) => {
        const raw = salaryComponentValues[component.id];
        if (raw == null || raw === "") return;
        const entered = Number(raw);
        if (!Number.isFinite(entered) || entered < 0) return;
        const base =
          component.calculationBase === "GROSS"
            ? grossBeforeConditional
            : basic;
        const from = Number(component.conditionFrom ?? 0);
        const to = Number(component.conditionTo ?? 0);
        const operator = component.conditionOperator ?? "GT";
        const matched =
          operator === "GT"
            ? base > from
            : operator === "GTE"
              ? base >= from
              : operator === "LT"
                ? base < from
                : operator === "LTE"
                  ? base <= from
                  : operator === "EQ"
                    ? base === from
                    : operator === "NEQ"
                      ? base !== from
                      : operator === "BETWEEN"
                        ? base >= from && base <= to
                        : false;
        if (!matched) return;
        const percentageResult = component.defaultPercentage != null;
        applyAmount(
          component,
          percentageResult ? (base * entered) / 100 : entered,
        );
      });

    const gross = basic + earnings;
    return {
      gross,
      deductions,
      employer,
      monthlyCtc: gross + employer,
      annualCtc: (gross + employer) * 12,
      net: gross - deductions,
    };
  }, [salaryBasic, applicableSalaryComponents, salaryComponentValues]);

  const selectedTaxRegime = useMemo(
    () =>
      taxConfiguration?.regimes.find(
        (regime) => regime.id === selectedTaxRegimeId,
      ) ?? null,
    [selectedTaxRegimeId, taxConfiguration],
  );

  const statutorySalaryPreview = useMemo(() => {
    const basic = Number(salaryBasic || 0);
    const gross = salaryPreview.gross;
    const effectiveDate = salaryEffectiveFrom || todayValue();

    const effectiveRule = (type: string) =>
      statutoryRules
        .filter(
          (rule) =>
            rule.ruleType.toUpperCase() === type &&
            rule.status.toUpperCase() === "ACTIVE" &&
            rule.effectiveFrom <= effectiveDate &&
            (!rule.effectiveTo || rule.effectiveTo >= effectiveDate),
        )
        .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ??
      null;

    const componentAmount = (component: SalaryComponent) => {
      const raw = salaryComponentValues[component.id];
      if (raw == null || raw === "") return 0;

      const entered = Number(raw);
      if (!Number.isFinite(entered) || entered < 0) return 0;

      const base = component.calculationBase === "GROSS" ? gross : basic;

      if (component.calculationType === "CONDITIONAL") {
        const from = Number(component.conditionFrom ?? 0);
        const to = Number(component.conditionTo ?? 0);
        const operator = component.conditionOperator ?? "GT";
        const matched =
          operator === "GT"
            ? base > from
            : operator === "GTE"
              ? base >= from
              : operator === "LT"
                ? base < from
                : operator === "LTE"
                  ? base <= from
                  : operator === "EQ"
                    ? base === from
                    : operator === "NEQ"
                      ? base !== from
                      : operator === "BETWEEN"
                        ? base >= from && base <= to
                        : false;

        if (!matched) return 0;
      }

      const percentageResult =
        component.calculationType === "PERCENTAGE" ||
        (component.calculationType === "CONDITIONAL" &&
          component.defaultPercentage != null);

      return percentageResult ? (base * entered) / 100 : entered;
    };

    const pfRule = effectiveRule("PF");
    const esiRule = effectiveRule("ESI");

    let pfBase = 0;
    let employeePf = 0;
    let employerPfTotal = 0;

    if (statutoryDetails.pfApplicable && pfRule && basic > 0) {
      const basis = (pfRule.calculationBasis ?? "BASIC").toUpperCase();

      if (basis === "GROSS") {
        pfBase = gross;
      } else if (
        basis === "BASIC_PLUS_SELECTED" ||
        basis === "BASIC_PLUS_SELECTED_ALLOWANCES"
      ) {
        const selectedIds = new Set(pfRule.calculationComponentIds ?? []);
        const selectedAllowanceTotal = applicableSalaryComponents
          .filter(
            (component) =>
              component.componentType === "EARNING" &&
              selectedIds.has(component.id),
          )
          .reduce((sum, component) => sum + componentAmount(component), 0);

        pfBase = basic + selectedAllowanceTotal;
      } else if (basis === "BASIC_PLUS_ALL_ALLOWANCES") {
        const allAllowanceTotal = applicableSalaryComponents
          .filter((component) => component.componentType === "EARNING")
          .reduce((sum, component) => sum + componentAmount(component), 0);

        pfBase = basic + allAllowanceTotal;
      } else {
        pfBase = basic;
      }

      const bypassCeiling =
        statutoryDetails.higherWagePf ||
        statutoryDetails.pfContributionBasis === "ACTUAL_BASIC";

      if (!bypassCeiling && pfRule.wageCeiling != null) {
        pfBase = Math.min(pfBase, Number(pfRule.wageCeiling));
      }

      employeePf = (pfBase * Number(pfRule.employeeRate ?? 0)) / 100;
      employerPfTotal = (pfBase * Number(pfRule.employerRate ?? 0)) / 100;
    }

    const epsRule = effectiveRule("EPS");
    let epsBase = 0;
    let employerEps = 0;
    let employerEpf = employerPfTotal;

    if (
      statutoryDetails.pfApplicable &&
      statutoryDetails.epsApplicable &&
      epsRule &&
      employerPfTotal > 0
    ) {
      epsBase = pfBase;

      if (epsRule.wageCeiling != null) {
        epsBase = Math.min(epsBase, Number(epsRule.wageCeiling));
      }

      const epsRate = Number(epsRule.employerRate ?? epsRule.employeeRate ?? 0);
      employerEps = Math.min(employerPfTotal, (epsBase * epsRate) / 100);
      employerEpf = Math.max(0, employerPfTotal - employerEps);
    }

    let employeeEsi = 0;
    let employerEsi = 0;
    let esiEligible = false;

    if (statutoryDetails.esiApplicable && esiRule && gross > 0) {
      const ceiling =
        esiRule.wageCeiling == null ? null : Number(esiRule.wageCeiling);
      esiEligible = ceiling == null || gross <= ceiling;

      if (esiEligible) {
        employeeEsi = (gross * Number(esiRule.employeeRate ?? 0)) / 100;
        employerEsi = (gross * Number(esiRule.employerRate ?? 0)) / 100;
      }
    }

    const customDeductions = salaryPreview.deductions;
    const employeeStatutory = employeePf + employeeEsi;
    const deductionsBeforeTds = customDeductions + employeeStatutory;
    const netBeforeTds = gross - deductionsBeforeTds;
    const estimatedMonthlyCtc =
      salaryPreview.monthlyCtc + employerPfTotal + employerEsi;

    return {
      pfRule,
      epsRule,
      esiRule,
      pfBase,
      epsBase,
      employeePf,
      employerPfTotal,
      employerEpf,
      employerEps,
      employeeEsi,
      employerEsi,
      esiEligible,
      customDeductions,
      employeeStatutory,
      deductionsBeforeTds,
      netBeforeTds,
      estimatedMonthlyCtc,
      estimatedAnnualCtc: estimatedMonthlyCtc * 12,
    };
  }, [
    salaryBasic,
    applicableSalaryComponents,
    salaryComponentValues,
    salaryEffectiveFrom,
    salaryPreview,
    statutoryDetails.epsApplicable,
    statutoryDetails.esiApplicable,
    statutoryDetails.higherWagePf,
    statutoryDetails.pfApplicable,
    statutoryDetails.pfContributionBasis,
    statutoryRules,
  ]);

  const saveSalarySetup = async (
    employeeId: number,
  ): Promise<SalaryStructure | null> => {
    if (!canManageSensitive || !salarySetupEnabled) return currentSalary;

    // Editing personal/work details must not create duplicate salary revisions.
    // A new salary revision is created only when Basic/components/pay settings changed.
    if (editing && currentSalary && !salaryDirty) return currentSalary;

    const basic = Number(salaryBasic || 0);
    if (!Number.isFinite(basic) || basic <= 0) {
      throw new Error(
        "Basic salary must be greater than zero when Salary & CTC setup is enabled.",
      );
    }
    const items = applicableSalaryComponents.flatMap((component) => {
      const raw = salaryComponentValues[component.id];
      if (raw == null || raw === "") return [];
      const value = Number(raw);
      if (!Number.isFinite(value) || value <= 0) return [];
      const percentageResult =
        component.calculationType === "PERCENTAGE" ||
        (component.calculationType === "CONDITIONAL" &&
          component.defaultPercentage != null);
      const percentage = percentageResult ? value : null;
      const amount = percentage != null ? (basic * percentage) / 100 : value;
      return [{ componentId: component.id, amount, percentage }];
    });
    const payload = {
      effectiveFrom: salaryEffectiveFrom,
      effectiveTo: null,
      currency: salaryCurrency,
      payFrequency: salaryPayFrequency,
      basicSalary: basic,
      items,
    };

    if (editing) {
      const sameDateRevision = salaryHistory.find(
        (row) => row.effectiveFrom === salaryEffectiveFrom,
      );

      /*
       * SAME EFFECTIVE DATE = correct the existing revision.
       *
       * The backend update endpoint refuses the correction when that salary
       * revision has already been used in payroll. In that case HR receives
       * the proper message and must choose a later Effective From date.
       */
      if (
        sameDateRevision &&
        currentSalary &&
        sameDateRevision.id === currentSalary.id
      ) {
        const saved = await salaryService.updateStructure(
          employeeId,
          sameDateRevision.id,
          payload,
        );

        setSalaryHistory((previous) =>
          previous.map((row) => (row.id === saved.id ? saved : row)),
        );
        setSalaryDirty(false);
        return saved;
      }

      /*
       * Do not let the current editor overwrite another historical/future
       * revision merely by selecting its date.
       */
      if (sameDateRevision) {
        throw new Error(
          `Another salary revision already starts on ${salaryEffectiveFrom}. ` +
            "Open that revision separately or choose a later effective date.",
        );
      }

      const latestStart = salaryHistory.reduce<string | null>(
        (latest, row) =>
          latest == null || row.effectiveFrom > latest
            ? row.effectiveFrom
            : latest,
        null,
      );

      /*
       * A genuinely new revision must begin after the latest saved revision.
       */
      if (!testDataMode && latestStart && salaryEffectiveFrom <= latestStart) {
        throw new Error(
          `A new salary revision must start after ${latestStart}.`,
        );
      }
    }

    const saved = await salaryService.createStructure(employeeId, payload);

    setSalaryHistory((previous) =>
      [saved, ...previous.filter((row) => row.id !== saved.id)].sort((a, b) =>
        b.effectiveFrom.localeCompare(a.effectiveFrom),
      ),
    );
    setSalaryDirty(false);
    return saved;
  };

  const resetContractEditor = () => {
    setEditingContractId(null);
    setContractType("PERMANENT");
    setContractWageType("MONTHLY");
    setContractDailyCalculationMethod("WORKING_DAYS");
    setContractWorkingDaysPerMonth("26");
    setContractHoursPerDay("8");
    setContractStartDate(form.employment.joiningDate || todayValue());
    setContractEndDate("");
    setContractStatus("ACTIVE");
    setContractNotes("");
    setContractFile(null);
  };

  const refreshEmployeeContracts = async (employeeId: number) => {
    const rows = await contractService.forEmployee(employeeId);
    setEmployeeContracts(rows);
    return rows;
  };

  const saveContractSetup = async (
    employeeId: number,
    _salary: SalaryStructure | null,
  ) => {
    if (!canManageSensitive || !contractSetupEnabled) return null;

    if (!contractStartDate) {
      throw new Error("Contract start date is required.");
    }
    if (contractEndDate && contractEndDate < contractStartDate) {
      throw new Error(
        "Contract end date cannot be before contract start date.",
      );
    }

    const payload: ContractPayload = {
      employeeId,
      // Contract always resolves the employee salary revision effective on its start date.
      // Do not force-link the latest salary revision, otherwise historical contracts can show
      // a different salary than the Employee Salary & Contract screen.
      salaryStructureId: null,
      startDate: contractStartDate,
      endDate: contractEndDate || null,
      contractType,
      wageType: contractWageType,
      dailyCalculationMethod: contractDailyCalculationMethod,
      workingDaysPerMonth:
        contractDailyCalculationMethod === "WORKING_DAYS"
          ? Number(contractWorkingDaysPerMonth || 26)
          : null,
      hoursPerDay: Number(contractHoursPerDay || 8),
      status: contractStatus,
      notes: contractNotes.trim(),
    };

    const saved = editingContractId
      ? await contractService.update(editingContractId, payload)
      : await contractService.create(payload);

    // Optional contract attachment. The contract itself saves even when no file is selected.
    if (contractFile) {
      const contractDocumentType = documentTypes.find(
        (type) => type.code.toUpperCase() === "CONTRACT",
      );

      if (contractDocumentType) {
        try {
          await documentService.upload(employeeId, {
            documentTypeId: contractDocumentType.id,
            documentName: `Contract ${saved.contractCode}`,
            documentNumber: saved.contractCode,
            file: contractFile,
          });
          setContractFile(null);
        } catch (attachmentError) {
          setPostCreateWarning(
            `Contract was saved, but the optional contract file could not be uploaded: ${apiErrorMessage(attachmentError)}`,
          );
        }
      } else {
        setPostCreateWarning(
          "Contract was saved, but the CONTRACT document type is not configured. Apply the contract document-type migration and retry the optional file upload.",
        );
      }
    }

    if (editing) {
      await refreshEmployeeContracts(employeeId);
      setContractSetupEnabled(false);
      resetContractEditor();
    }
    return saved;
  };

  const editContract = (contract: EmployeeContract) => {
    setEditingContractId(contract.id);
    setContractType(contract.contractType || "PERMANENT");
    setContractWageType(
      (contract.wageType || "MONTHLY") as "MONTHLY" | "DAILY" | "HOURLY",
    );
    setContractDailyCalculationMethod(
      (contract.dailyCalculationMethod || "WORKING_DAYS") as
        "WORKING_DAYS" | "CALENDAR_DAYS" | "FIXED_30",
    );
    setContractWorkingDaysPerMonth(String(contract.workingDaysPerMonth ?? 26));
    setContractHoursPerDay(String(contract.hoursPerDay ?? 8));
    setContractStartDate(contract.startDate);
    setContractEndDate(contract.endDate ?? "");
    setContractStatus(contract.status || "ACTIVE");
    setContractNotes(contract.notes ?? "");
    setContractSetupEnabled(true);
  };

  const deleteContract = async (contract: EmployeeContract) => {
    if (!id) return;

    setContractActionBusy(true);
    setError("");

    try {
      await contractService.remove(contract.id);

      // Remove immediately so the deleted contract never remains visible
      // while the API reloads.
      setEmployeeContracts((rows) =>
        rows.filter((row) => row.id !== contract.id),
      );

      if (editingContractId === contract.id) {
        setContractSetupEnabled(false);
        resetContractEditor();
      }

      setContractToDelete(null);
      await refreshEmployeeContracts(Number(id));
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setContractActionBusy(false);
    }
  };

  const toggleContractStatus = async (contract: EmployeeContract) => {
    if (!id) return;
    setContractActionBusy(true);
    setError("");
    try {
      await contractService.changeStatus(
        contract.id,
        contract.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
      );
      await refreshEmployeeContracts(Number(id));
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setContractActionBusy(false);
    }
  };

  const availableDepartments = useMemo(() => {
    const active = departments.filter(
      (department) => department.status === "ACTIVE",
    );

    if (user?.role !== "MANAGER") {
      return active;
    }

    const configured =
      currentUserProfile?.managedDepartments?.map(
        (item) => item.departmentId,
      ) ?? [];

    const fallback = currentUserProfile?.employment?.departmentId
      ? [currentUserProfile.employment!.departmentId!]
      : [];

    const allowed = new Set(configured.length ? configured : fallback);

    return active.filter((department) => allowed.has(department.id));
  }, [departments, currentUserProfile, user?.role]);

  const filteredDesignations = useMemo(
    () =>
      designations.filter((designation) => {
        if (designation.status !== "ACTIVE") {
          return false;
        }

        const selectedDepartmentId = form.employment.departmentId;

        if (!selectedDepartmentId) {
          return true;
        }

        /* Keep legacy designations visible until HR links them to a department. */
        return (
          designation.departmentId == null ||
          designation.departmentId === selectedDepartmentId
        );
      }),
    [designations, form.employment.departmentId],
  );

  const selectedDesignation = useMemo(
    () =>
      designations.find(
        (designation) => designation.id === form.employment.designationId,
      ) ?? null,
    [designations, form.employment.designationId],
  );

  const selectedLevel = useMemo(
    () => levels.find((level) => level.id === form.employment.levelId) ?? null,
    [levels, form.employment.levelId],
  );

  const managerOptions = useMemo(
    () =>
      managers.filter((manager) => {
        if (manager.id === Number(id)) {
          return false;
        }

        if (
          selectedLevel &&
          manager.levelRank != null &&
          manager.levelRank <= selectedLevel.rankOrder
        ) {
          return false;
        }

        /*
         * Reporting manager may come from their official department OR from
         * a department explicitly assigned to their management scope.
         */
        if (form.employment.departmentId) {
          const managesSelectedDepartment =
            manager.managedDepartments?.some(
              (department) =>
                department.departmentId === form.employment.departmentId,
            ) ?? false;

          const officialDepartmentMatches =
            manager.departmentId === form.employment.departmentId;

          if (!managesSelectedDepartment && !officialDepartmentMatches) {
            return false;
          }
        }

        return true;
      }),
    [managers, id, selectedLevel, form.employment.departmentId],
  );

  // Only serializable form values are persisted. File objects must be reselected.
  const snapshotDraft = (): Record<string, unknown> => ({
    form,
    statutoryDetails,
    pendingBankAccounts,
    pendingDocuments: pendingDocuments.map(({ file, ...rest }) => rest),
    selectedTaxRegimeId,
    previousEmployerIncome,
    previousEmployerTds,
    otherTaxableIncome,
    salaryBasic,
    salaryEffectiveFrom,
    salaryCurrency,
    salaryPayFrequency,
    salaryComponentValues,
    contractType,
    contractWageType,
    contractWorkingDaysPerMonth,
    contractHoursPerDay,
    contractStartDate,
    contractEndDate,
    contractNotes,
  });

  const restoreDraft = (draft: EmployeeDraft) => {
    const p = draft.payload as Record<string, any>;
    if (p.form) setForm(p.form as EmployeeCreatePayload);
    if (p.statutoryDetails) setStatutoryDetails(p.statutoryDetails);
    if (Array.isArray(p.pendingBankAccounts)) {
      const restoredEmployeeName = employeeNameForBank(
        (p.form as EmployeeCreatePayload | undefined) ?? form,
      );
      setPendingBankAccounts(
        (p.pendingBankAccounts as PendingBankAccount[]).map((account) => ({
          ...account,
          // Old drafts with a different, nonempty holder name are treated as edits.
          accountHolderNameEdited:
            account.accountHolderNameEdited ??
            (Boolean(account.accountHolderName?.trim()) &&
              account.accountHolderName.trim() !== restoredEmployeeName),
        })),
      );
    }
    // Uploaded bytes cannot be serialized into a JSON draft.
    if (p.selectedTaxRegimeId !== undefined)
      setSelectedTaxRegimeId(p.selectedTaxRegimeId);
    if (p.previousEmployerIncome !== undefined)
      setPreviousEmployerIncome(p.previousEmployerIncome);
    if (p.previousEmployerTds !== undefined)
      setPreviousEmployerTds(p.previousEmployerTds);
    if (p.otherTaxableIncome !== undefined)
      setOtherTaxableIncome(p.otherTaxableIncome);
    if (p.salaryBasic !== undefined) setSalaryBasic(p.salaryBasic);
    if (p.salaryEffectiveFrom !== undefined)
      setSalaryEffectiveFrom(p.salaryEffectiveFrom);
    if (p.salaryCurrency !== undefined) setSalaryCurrency(p.salaryCurrency);
    if (p.salaryPayFrequency !== undefined)
      setSalaryPayFrequency(p.salaryPayFrequency);
    if (p.salaryComponentValues !== undefined)
      setSalaryComponentValues(p.salaryComponentValues);
    if (p.contractType !== undefined) setContractType(p.contractType);
    if (p.contractWageType !== undefined)
      setContractWageType(p.contractWageType);
    if (p.contractWorkingDaysPerMonth !== undefined)
      setContractWorkingDaysPerMonth(p.contractWorkingDaysPerMonth);
    if (p.contractHoursPerDay !== undefined)
      setContractHoursPerDay(p.contractHoursPerDay);
    if (p.contractStartDate !== undefined)
      setContractStartDate(p.contractStartDate);
    if (p.contractEndDate !== undefined) setContractEndDate(p.contractEndDate);
    if (p.contractNotes !== undefined) setContractNotes(p.contractNotes);
    setCompletedDraftTabs(draft.completedSections);
    // When the last saved section is complete, resume at the next unfinished one.
    // If it was saved as partial, reopen that same section.
    const completed = new Set(draft.completedSections);
    const savedIndex = employeeFormTabs.findIndex(
      (tab) => tab.value === draft.section,
    );
    const resumeOrder = [
      ...employeeFormTabs.slice(savedIndex + 1),
      ...employeeFormTabs.slice(0, savedIndex + 1),
    ];
    const resumeTab = completed.has(draft.section)
      ? (resumeOrder.find((tab) => !completed.has(tab.value))?.value ??
        draft.section)
      : draft.section;
    setActiveTab(resumeTab);
    setDraftId(draft.id);
    setDraftMessage(
      `Draft restored. ${draft.completedSections.length} of 8 sections completed.`,
    );
  };

  useEffect(() => {
    if (
      editing ||
      payrollContractMode ||
      !user ||
      (!["ADMIN", "HR"].includes(user.role) &&
        !(accountScope?.platformAdmin && selectedCompany))
    )
      return;
    const requested = searchParams.get("draft");
    if (requested)
      employeeDraftService
        .get(requested)
        .then(restoreDraft)
        .catch((e) => setError(apiErrorMessage(e)));
    // Restore once when entering this screen, never on form edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, payrollContractMode]);

  // Contact emails live in a hidden (but mounted) section when the user is on
  // Documents. Validate them from React state rather than asking Chrome to
  // focus an invisible input. Missing emails are required for registration,
  // but optional during editing if the existing record is incomplete.
  const contactValidationError = (
    requireRegistrationEmails: boolean,
  ): string | null => {
    const official = (form.officialEmail ?? "").trim();
    const personal = (form.personalEmail ?? "").trim();

    if (requireRegistrationEmails && !official) {
      return "Official email is required. Complete Contact Info.";
    }
    if (official && !isValidEmailAddress(official)) {
      return "Enter a valid official email in Contact Info.";
    }
    if (requireRegistrationEmails && !personal) {
      return "Personal email is required to send employee login credentials.";
    }
    if (personal && !isValidEmailAddress(personal)) {
      return "Enter a valid personal email in Contact Info.";
    }
    const invalidEmergency = form.emergencyContacts.some(
      (contact) =>
        Boolean(contact.email?.trim()) &&
        !isValidEmailAddress(contact.email!.trim()),
    );
    if (invalidEmergency) {
      return "Correct the invalid emergency contact email in Contact Info.";
    }
    return null;
  };

  const saveEmployeeDraft = async (
    complete: boolean,
    goNext: boolean,
    exitAfterSave = false,
  ) => {
    if (editing || payrollContractMode) return;
    if (
      complete &&
      activeTab === "PERSONAL" &&
      !["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].includes(
        form.bloodGroup || "",
      )
    ) {
      setError("Blood group is mandatory to complete Personal Information.");
      return;
    }
    if (complete && activeTab === "CONTACT") {
      const issue = contactValidationError(true);
      if (issue) {
        setActiveTab("CONTACT");
        setError(issue);
        return;
      }
    }
    if (complete && activeTab === "PERSONAL" && !(await validateEmployeeCode()))
      return;
    setDraftBusy(true);
    setError("");
    setDraftMessage("");
    try {
      const currentId = draftId ?? (await employeeDraftService.create()).id;
      const saved = await employeeDraftService.save(
        currentId,
        activeTab,
        snapshotDraft(),
        complete,
      );
      setDraftId(currentId);
      setCompletedDraftTabs(saved.completedSections);
      setDraftMessage(
        complete ? "Section saved successfully." : "Draft saved successfully.",
      );
      if (exitAfterSave) {
        navigate("/employees");
        return;
      }
      if (goNext) {
        const i = employeeFormTabs.findIndex((tab) => tab.value === activeTab);
        if (i < employeeFormTabs.length - 1)
          setActiveTab(employeeFormTabs[i + 1].value);
      }
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setDraftBusy(false);
    }
  };

  // Populate only for a new employee, never overwrite a restored draft or manual ID.
  useEffect(() => {
    if (editing || payrollContractMode || searchParams.get("draft")) return;
    let active = true;
    employeeCodeService
      .next()
      .then((code) => {
        if (active)
          setForm((f) =>
            f.employeeCode.trim() ? f : { ...f, employeeCode: code },
          );
      })
      .catch(() => {
        if (active) setEmployeeCodeMessage("Unable to suggest an employee ID.");
      });
    return () => {
      active = false;
    };
  }, [editing, payrollContractMode, searchParams]);

  const validateEmployeeCode = async (): Promise<boolean> => {
    const code = form.employeeCode.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_-]{2,29}$/.test(code)) {
      setError("Employee ID must be 3–30 characters, starting with a letter.");
      return false;
    }
    try {
      if (!(await employeeCodeService.available(code, draftId ?? undefined))) {
        setError(`Employee ID ${code} is already used. Choose another ID.`);
        return false;
      }
      return true;
    } catch (e) {
      setError(apiErrorMessage(e));
      return false;
    }
  };

  // Automatically check availability 450 ms after typing stops.
  // Ignore results from older requests when the user changes the code quickly.
  useEffect(() => {
    if (editing || payrollContractMode) return;
    const code = form.employeeCode.trim().toUpperCase();
    if (!code) {
      setEmployeeCodeMessage("");
      return;
    }
    if (!/^[A-Z][A-Z0-9_-]{2,29}$/.test(code)) {
      setEmployeeCodeMessage("Use 3–30 characters, beginning with a letter.");
      return;
    }
    let cancelled = false;
    setEmployeeCodeMessage("Checking availability...");
    const timer = window.setTimeout(async () => {
      try {
        const available = await employeeCodeService.available(
          code,
          draftId ?? undefined,
        );
        if (!cancelled) {
          setEmployeeCodeMessage(
            available
              ? "Employee ID is available"
              : "Employee ID already exists",
          );
        }
      } catch {
        if (!cancelled)
          setEmployeeCodeMessage("Unable to check availability. Try again.");
      }
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [form.employeeCode, draftId, editing, payrollContractMode]);

  const setField = <K extends keyof EmployeeCreatePayload>(
    key: K,
    value: EmployeeCreatePayload[K],
  ) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const setEmployment = (
    key: keyof EmployeeCreatePayload["employment"],
    value: unknown,
  ) => {
    setForm((current) => ({
      ...current,

      employment: {
        ...current.employment,

        [key]: value,
      },
    }));
  };

  const updateAddress = (
    index: number,

    key: keyof Address,

    value: string | boolean,
  ) => {
    setForm((current) => ({
      ...current,

      addresses: current.addresses.map((address, addressIndex) =>
        addressIndex === index
          ? {
              ...address,
              [key]: value,
            }
          : address,
      ),
    }));
  };

  const addEmergencyContact = () => {
    setForm((current) => ({
      ...current,

      emergencyContacts: [
        ...current.emergencyContacts,

        {
          name: "",

          relationship: "",

          phone: "",

          alternatePhone: "",

          email: "",
        },
      ],
    }));
  };

  const updateEmergencyContact = (
    index: number,

    key: keyof EmergencyContact,

    value: string,
  ) => {
    setForm((current) => ({
      ...current,

      emergencyContacts: current.emergencyContacts.map(
        (contact, contactIndex) =>
          contactIndex === index
            ? {
                ...contact,
                [key]: value,
              }
            : contact,
      ),
    }));
  };

  const removeEmergencyContact = (index: number) => {
    setForm((current) => ({
      ...current,

      emergencyContacts: current.emergencyContacts.filter(
        (_, contactIndex) => contactIndex !== index,
      ),
    }));
  };

  const updatePendingBankAccount = (
    key: string,
    field: keyof Omit<PendingBankAccount, "key">,
    value: string | boolean,
  ) => {
    setPendingBankAccounts((current) =>
      current.map((account) =>
        account.key === key
          ? {
              ...account,
              [field]: value,
              ...(field === "accountHolderName"
                ? { accountHolderNameEdited: true }
                : {}),
            }
          : account,
      ),
    );
  };

  const addPendingBankAccount = () => {
    setPendingBankAccounts((current) => [
      ...current,
      emptyBankAccount(
        bankAccounts.length === 0 &&
          current.every((account) => !account.primary),
      ),
    ]);
  };

  const removePendingBankAccount = (key: string) => {
    setPendingBankAccounts((current) =>
      current.filter((account) => account.key !== key),
    );
  };

  const updatePendingDocument = (
    key: string,
    field: keyof Omit<PendingDocument, "key">,
    value: number | string | File | null,
  ) => {
    setPendingDocuments((current) =>
      current.map((document) =>
        document.key === key
          ? {
              ...document,
              [field]: value,
            }
          : document,
      ),
    );
  };

  const addCustomDocument = () => {
    const name = customDocumentName.trim();
    const type = documentTypes.find(
      (t) => t.code === "OTHER" && t.status === "ACTIVE",
    );
    if (!name || !type) return;
    const fullName = `${customDocumentCategory === "MARKSHEET" ? "Marksheet" : "Document"}: ${name}`;
    if (
      pendingDocuments.some(
        (row) => row.documentName.toLowerCase() === fullName.toLowerCase(),
      )
    )
      return;
    setPendingDocuments((rows) => [...rows, emptyDocument(fullName, type.id)]);
    setCustomDocumentName("");
  };

  const removePendingDocument = (key: string) => {
    setPendingDocuments((current) =>
      current.filter((document) => document.key !== key),
    );
  };

  const validateSupplementalData = () => {
    if (!canManageSensitive) {
      return null;
    }

    for (const account of pendingBankAccounts) {
      // The suggested holder name alone must not make the optional bank row required.
      const hasAnyValue = Boolean(
        account.bankName.trim() ||
        account.accountNumber.trim() ||
        account.ifscCode.trim() ||
        account.branchName.trim(),
      );

      if (
        hasAnyValue &&
        (!bankHolderName(account).trim() ||
          !account.bankName.trim() ||
          !account.accountNumber.trim() ||
          !account.ifscCode.trim())
      ) {
        return "Complete Account holder, Bank name, Account number and IFSC for each bank account.";
      }
    }

    if (
      statutoryDetails.professionalTaxApplicable &&
      !statutoryDetails.professionalTaxStateCode.trim()
    ) {
      return "Select Professional Tax state.";
    }

    for (const document of pendingDocuments) {
      // Document upload is optional. Only validate a row when a file is selected.
      if (document.file && !document.documentTypeId) {
        return "A selected file requires a valid document type.";
      }
      if (
        document.file &&
        (!DOCUMENT_EXTENSIONS.test(document.file.name) ||
          document.file.size < 1 ||
          document.file.size > DOCUMENT_MAX_BYTES)
      ) {
        return "Documents must be JPG, JPEG, PNG, PDF, DOC or DOCX and at most 1 MB.";
      }
    }

    return null;
  };

  const saveSupplementalData = async (employeeId: number) => {
    if (!canManageSensitive) {
      return;
    }

    const completedBanks = pendingBankAccounts.filter(
      (account) =>
        bankHolderName(account).trim() &&
        account.bankName.trim() &&
        account.accountNumber.trim() &&
        account.ifscCode.trim(),
    );

    for (const account of completedBanks) {
      await bankAccountService.create(employeeId, {
        accountHolderName: bankHolderName(account).trim(),

        bankName: account.bankName.trim(),

        accountNumber: account.accountNumber.trim(),

        ifscCode: account.ifscCode.trim().toUpperCase(),

        branchName: account.branchName.trim() || undefined,

        accountType: account.accountType,

        purpose: "SALARY",

        verificationStatus: "PENDING",

        active: true,

        effectiveFrom: todayValue(),

        primary: account.primary,
      });

      // Remove each successfully saved draft immediately so retrying after a
      // later failure cannot create the same bank account twice.
      setPendingBankAccounts((current) =>
        current.filter((item) => item.key !== account.key),
      );
    }

    const hasStatutoryData =
      statutoryDetails.pfApplicable ||
      statutoryDetails.epsApplicable ||
      statutoryDetails.esiApplicable ||
      statutoryDetails.professionalTaxApplicable ||
      Boolean(statutoryDetails.uan.trim()) ||
      Boolean(statutoryDetails.pfMemberId.trim()) ||
      Boolean(statutoryDetails.epsNumber.trim()) ||
      Boolean(statutoryDetails.esiIpNumber.trim());

    if (hasStatutoryData) {
      await statutoryService.save(employeeId, {
        pfApplicable: statutoryDetails.pfApplicable,
        uan: statutoryDetails.uan.trim() || undefined,
        pfMemberId: statutoryDetails.pfMemberId.trim() || undefined,
        pfJoiningDate: statutoryDetails.pfJoiningDate || null,
        pfExitDate: null,
        pfContributionBasis: statutoryDetails.pfContributionBasis,
        higherWagePf: statutoryDetails.higherWagePf,
        epsApplicable: statutoryDetails.epsApplicable,
        epsNumber: statutoryDetails.epsNumber.trim() || undefined,
        epsJoiningDate: statutoryDetails.epsJoiningDate || null,
        esiApplicable: statutoryDetails.esiApplicable,
        esiIpNumber: statutoryDetails.esiIpNumber.trim() || undefined,
        esiJoiningDate: statutoryDetails.esiJoiningDate || null,
        esiExitDate: null,
        professionalTaxApplicable: statutoryDetails.professionalTaxApplicable,
        professionalTaxStateCode: statutoryDetails.professionalTaxApplicable
          ? statutoryDetails.professionalTaxStateCode.trim().toUpperCase()
          : undefined,
        kycStatus: statutoryDetails.kycStatus,
        effectiveFrom: statutoryDetails.effectiveFrom,
        effectiveTo: null,
        active: true,
      });
    }

    if (taxConfiguration && selectedTaxRegimeId) {
      const profile =
        employeeTaxProfile ??
        (await taxService.employeeProfile(
          employeeId,
          taxConfiguration.taxYear,
        ));

      const savedTaxProfile = await taxService.saveEmployeeProfile(
        employeeId,
        {
          regimeId: selectedTaxRegimeId,
          pan: null,
          residentialStatus: profile.residentialStatus || "RESIDENT",
          previousEmployerIncome: Math.max(
            0,
            Number(previousEmployerIncome || 0),
          ),
          previousEmployerTds: Math.max(0, Number(previousEmployerTds || 0)),
          otherIncome: Math.max(0, Number(otherTaxableIncome || 0)),
          taxCalculationMode: profile.taxCalculationMode || "AUTO",
          fixedMonthlyTax: profile.fixedMonthlyTax ?? null,
          declarationStatus: profile.declarationStatus || "DRAFT",
          proofStatus: profile.proofStatus || "NOT_SUBMITTED",
          declarations: profile.declarations.map((item) => ({
            deductionRuleId: item.deductionRuleId,
            declaredAmount: Number(item.declaredAmount ?? 0),
            approvedAmount: Number(item.approvedAmount ?? 0),
            proofReference: item.proofReference ?? null,
            status: item.status,
          })),
        },
        taxConfiguration.taxYear,
      );

      setEmployeeTaxProfile(savedTaxProfile);
    }

    const completedDocuments = pendingDocuments.filter(
      (
        document,
      ): document is PendingDocument & {
        documentTypeId: number;
        file: File;
      } => document.documentTypeId != null && document.file != null,
    );

    for (const document of completedDocuments) {
      await documentService.upload(employeeId, {
        documentTypeId: document.documentTypeId,

        documentName: document.documentName.trim() || undefined,

        documentNumber: document.documentNumber.trim() || undefined,

        expiryDate: document.expiryDate || undefined,

        file: document.file,
      });

      // Same retry protection for uploaded documents.
      setPendingDocuments((current) =>
        current.filter((item) => item.key !== document.key),
      );
    }
  };

  const deleteExistingBank = async () => {
    if (!bankToDelete) {
      return;
    }

    setDeletingAttachment(true);

    setError("");

    try {
      await bankAccountService.remove(bankToDelete.id);

      setBankAccounts((current) =>
        current.filter((account) => account.id !== bankToDelete.id),
      );

      setBankToDelete(null);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setDeletingAttachment(false);
    }
  };

  const deleteExistingDocument = async () => {
    if (!documentToDelete) {
      return;
    }

    setDeletingAttachment(true);

    setError("");

    try {
      await documentService.remove(documentToDelete.id);

      setEmployeeDocuments((current) =>
        current.filter((document) => document.id !== documentToDelete.id),
      );

      setDocumentToDelete(null);
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setDeletingAttachment(false);
    }
  };

  /**
   * Submit employee form.
   */
  const archiveEmployee = async () => {
    if (!editing || !id || user?.role !== "ADMIN") return;

    setArchiveDialogOpen(false);
    setSaving(true);
    setError("");

    try {
      await employeeService.archive(Number(id));
      navigate("/employees");
    } catch (exception) {
      setError(apiErrorMessage(exception));
    } finally {
      setSaving(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    setError("");
    if (
      !payrollContractMode &&
      !["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].includes(
        form.bloodGroup || "",
      )
    ) {
      setError("Blood group is mandatory.");
      setActiveTab("PERSONAL");
      return;
    }

    if (!payrollContractMode) {
      const contactIssue = contactValidationError(!editing);
      if (contactIssue) {
        setActiveTab("CONTACT");
        setError(contactIssue);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    if (!payrollContractMode) {
      const supplementalError = validateSupplementalData();

      if (supplementalError) {
        setError(supplementalError);

        window.scrollTo({
          top: 0,
          behavior: "smooth",
        });

        return;
      }
    }

    // noValidate disables the browser's automatic submission blocking for
    // hidden sections. Explicitly check remaining HTML constraints (dates,
    // numeric min/max, etc.), and open the section containing the error.
    const invalidControl = Array.from(
      event.currentTarget.querySelectorAll<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >("input, select, textarea"),
    ).find((control) => !control.disabled && !control.checkValidity());

    if (invalidControl) {
      const sectionTab = invalidControl.closest<HTMLElement>(
        "[data-employee-tab]",
      )?.dataset.employeeTab;
      const tab = employeeFormTabs.find(
        (item) => item.value === sectionTab,
      )?.value;
      setActiveTab(tab ?? activeTab);
      const label =
        invalidControl
          .closest("label")
          ?.querySelector(".label")
          ?.textContent?.trim() ?? "a form field";
      setError(`Correct ${label}: ${invalidControl.validationMessage}`);
      requestAnimationFrame(() => {
        invalidControl.focus({ preventScroll: true });
        invalidControl.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }

    /*
     * Manager can never submit another role.
     */
    const roleToSave: Role =
      effectiveRole === "MANAGER" ? "EMPLOYEE" : form.role;

    setSaving(true);

    try {
      /*
       * Payroll -> Contracts focused editor:
       * save only Salary & Contract. Never modify personal/work/bank/
       * statutory/document fields from this workflow.
       */
      if (payrollContractMode && editing && id) {
        const employeeId = Number(id);

        const savedSalary = await saveSalarySetup(employeeId);

        await saveContractSetup(employeeId, savedSalary);

        navigate(returnTo, {
          replace: true,
        });

        return;
      }

      if (editing) {
        await employeeService.update(
          Number(id),

          {
            firstName: form.firstName,

            middleName: form.middleName,

            lastName: form.lastName,

            officialEmail: form.officialEmail,

            personalEmail: form.personalEmail,

            phone: form.phone,

            alternatePhone: form.alternatePhone,

            dateOfBirth: form.dateOfBirth || undefined,

            gender: form.gender,

            maritalStatus: form.maritalStatus,

            bloodGroup: form.bloodGroup,

            nationality: form.nationality,

            /*
             * Do not modify lifecycle status from edit profile.
             * Status has its own Admin/HR dialog.
             */
            employmentStatus: undefined,

            role: canManageSensitive ? form.role : undefined,

            managedDepartmentIds: canManageSensitive
              ? form.managedDepartmentIds
              : undefined,

            additionalDepartmentIds: form.additionalDepartmentIds ?? [],

            employment: cleanEmployment(form.employment),

            addresses: form.addresses,

            emergencyContacts: form.emergencyContacts.filter((contact) =>
              Boolean(contact.name && contact.phone),
            ),
          },
        );

        await saveSupplementalData(Number(id));

        const savedSalary = await saveSalarySetup(Number(id));
        await saveContractSetup(Number(id), savedSalary);

        navigate(`/employees/${id}`);

        return;
      }

      const createResponse = await employeeService.create({
        ...form,

        role: roleToSave,

        personalEmail: form.personalEmail?.trim(),

        employment: cleanEmployment(form.employment),

        addresses: form.addresses,

        emergencyContacts: form.emergencyContacts.filter((contact) =>
          Boolean(contact.name && contact.phone),
        ),
      });

      /*
       * The employee master has already been created at this point.
       * Supplemental bank/document saving is intentionally handled in a
       * separate try/catch so a later upload failure never encourages the
       * user to submit the employee form again and create a duplicate.
       */
      setPostCreateWarning("");

      try {
        await saveSupplementalData(createResponse.employee.id);
        const savedSalary = await saveSalarySetup(createResponse.employee.id);
        await saveContractSetup(createResponse.employee.id, savedSalary);
      } catch (supplementalException) {
        setPostCreateWarning(
          `Employee was created successfully, but some bank, statutory, document, salary or contract details could not be saved: ${apiErrorMessage(
            supplementalException,
          )}. Open Edit Employee to retry the remaining items.`,
        );
      }

      /*
       * Show the one-time password once on the success screen.
       * The backend also attempts delivery to personal email.
       */
      if (draftId)
        await employeeDraftService.remove(draftId).catch(() => undefined);
      setCreatedTemporaryPassword(createResponse.temporaryPassword);

      setCreated(true);
    } catch (exception) {
      setError(apiErrorMessage(exception));

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingBlock label="Preparing employee form…" />;
  }

  /**
   * Success screen.
   */
  if (created) {
    return (
      <div
        className="
          mx-auto
          max-w-2xl
        "
      >
        <div
          className="
            card
            overflow-hidden
          "
        >
          <div
            className="
              bg-gradient-to-br
              from-emerald-500
              to-teal-600

              p-8

              text-center
              text-white
            "
          >
            <div
              className="
                mx-auto

                grid
                h-16
                w-16
                place-items-center

                rounded-3xl

                bg-white/15

                ring-1
                ring-white/20
              "
            >
              <CheckCircle2 size={32} />
            </div>

            <h1
              className="
                mt-5

                text-3xl
                font-black
              "
            >
              Employee created
            </h1>

            <p
              className="
                mt-2

                text-sm
                text-emerald-50
              "
            >
              The employee profile and login account are ready.
            </p>
          </div>

          <div
            className="
              p-7
              sm:p-8
            "
          >
            {postCreateWarning && (
              <div className="mb-5 rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                <strong>
                  Employee created, additional setup needs attention.
                </strong>
                <div className="mt-1">{postCreateWarning}</div>
              </div>
            )}

            <div
              className="
                rounded-3xl

                border
                border-emerald-200

                bg-emerald-50

                p-5

                text-sm
                leading-6

                text-emerald-800
              "
            >
              Login credentials are sent to the official/login email and also to
              the personal email when it is available and different. Personal
              email:
              <strong
                className="
                  ml-1
                "
              >
                {form.personalEmail}
              </strong>
              <br />
              The employee should sign in using:
              <strong
                className="
                  ml-1
                "
              >
                {form.officialEmail}
              </strong>
              <br />
              The temporary password must be changed after first login.
            </div>

            <div className="mt-5 rounded-3xl border border-violet-200 bg-violet-50 p-5 dark:border-violet-900 dark:bg-violet-950/30">
              <div className="text-xs font-black uppercase tracking-wider text-violet-500">
                One-time temporary password
              </div>

              <div className="mt-2 break-all font-mono text-xl font-black text-violet-800 dark:text-violet-200">
                {createdTemporaryPassword || "Password returned by backend"}
              </div>

              <p className="mt-2 text-xs leading-5 text-violet-700 dark:text-violet-300">
                Copy this now. It is shown only on this success screen. The same
                credentials are also sent to the official/login email and the
                distinct personal email when SMTP is enabled.
              </p>
            </div>

            <div
              className="
                mt-6

                flex
                flex-wrap
                justify-center

                gap-3
              "
            >
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setForm(createEmptyForm());

                  setPendingBankAccounts([emptyBankAccount(true)]);

                  setPendingDocuments([emptyDocument()]);

                  setPostCreateWarning("");

                  setCreatedTemporaryPassword("");

                  setCreated(false);
                }}
              >
                Add another employee
              </button>

              <button
                type="button"
                className="btn-primary"
                onClick={() => navigate("/employees")}
              >
                Go to employees
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="pb-24">
      <PageHeader
        title={
          payrollContractMode
            ? "Edit Salary & Contract"
            : editing
              ? "Edit employee"
              : "Add employee"
        }
        description={
          payrollContractMode
            ? "Update only salary and contract details. Save or Cancel returns to Payroll → Contracts."
            : editing
              ? "Edit employee, salary, contract and payroll details."
              : "Create the employee and complete the required payroll details."
        }
        actions={
          !payrollContractMode && editing && user?.role === "ADMIN" ? (
            <button
              type="button"
              className="btn-secondary text-rose-600"
              disabled={saving}
              onClick={() => setArchiveDialogOpen(true)}
            >
              Archive employee
            </button>
          ) : undefined
        }
      />

      <ErrorAlert message={error} />

      {payrollContractMode && (
        <div className="mt-5 rounded-2xl border border-violet-200 bg-violet-50 px-5 py-4 text-sm text-violet-900 dark:border-violet-900 dark:bg-violet-950/30 dark:text-violet-200">
          <strong>Payroll contract editor.</strong> Personal, work, bank,
          statutory, previous-income and document sections are intentionally
          hidden. Historical effective dates are allowed here so old payroll
          periods can be repaired and recalculated.
        </div>
      )}

      {!editing && !payrollContractMode && draftMessage && (
        <div
          role="status"
          className="mt-4 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {draftMessage}
        </div>
      )}

      <section className="card mt-5 overflow-hidden">
        {!payrollContractMode && (
          <div className="overflow-x-auto border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
            <div className="flex min-w-max items-center gap-1 px-4 sm:px-6">
              {employeeFormTabs.map((tab) => {
                const selected = activeTab === tab.value;

                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setActiveTab(tab.value)}
                    className={`whitespace-nowrap border-b-2 px-4 py-4 text-sm font-semibold transition ${
                      selected
                        ? "border-violet-600 text-violet-700 dark:text-violet-300"
                        : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {!editing && completedDraftTabs.includes(tab.value) && (
                        <CheckCircle2
                          size={14}
                          className="text-emerald-500"
                          aria-label="Section completed"
                        />
                      )}
                      {tab.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="p-4 sm:p-6">
          {renderAllSections && (
            <div>
              {/* Account / personal */}
              <FormSection
                number="1"
                title="Personal information"
                description="Employee identity and personal details"
                icon={<UserRound size={19} />}
                className={activeTab === "PERSONAL" ? "" : "hidden"}
                tab="PERSONAL"
              >
                <div
                  className="
                grid

                gap-4

                md:grid-cols-2
                lg:grid-cols-3
              "
                >
                  <div>
                    <TextField
                      label="Employee code *"
                      value={form.employeeCode}
                      disabled={editing}
                      onChange={(value) => {
                        setField("employeeCode", value.toUpperCase());
                      }}
                    />
                    {!editing && employeeCodeMessage && (
                      <p
                        role="status"
                        aria-live="polite"
                        className={`mt-1 text-xs ${
                          employeeCodeMessage === "Employee ID is available"
                            ? "text-green-600"
                            : employeeCodeMessage ===
                                  "Employee ID already exists" ||
                                employeeCodeMessage.startsWith("Unable") ||
                                employeeCodeMessage.startsWith("Use ")
                              ? "text-red-600"
                              : "text-slate-500"
                        }`}
                      >
                        {employeeCodeMessage}
                      </p>
                    )}
                  </div>

                  <TextField
                    label="First name *"
                    value={form.firstName}
                    onChange={(value) => setField("firstName", value)}
                  />

                  <TextField
                    label="Middle name"
                    value={form.middleName ?? ""}
                    onChange={(value) => setField("middleName", value)}
                  />

                  <TextField
                    label="Last name *"
                    value={form.lastName}
                    onChange={(value) => setField("lastName", value)}
                  />

                  <TextField
                    label="Date of birth"
                    type="date"
                    value={form.dateOfBirth ?? ""}
                    onChange={(value) => setField("dateOfBirth", value)}
                  />

                  <SelectField
                    label="Gender"
                    value={form.gender ?? ""}
                    onChange={(value) => setField("gender", value)}
                    options={[
                      {
                        value: "",
                        label: "Select",
                      },
                      {
                        value: "MALE",
                        label: "Male",
                      },
                      {
                        value: "FEMALE",
                        label: "Female",
                      },
                      {
                        value: "OTHER",
                        label: "Other",
                      },
                    ]}
                  />

                  <SelectField
                    label="Marital status"
                    value={form.maritalStatus ?? ""}
                    onChange={(value) => setField("maritalStatus", value)}
                    options={[
                      {
                        value: "",
                        label: "Select",
                      },
                      {
                        value: "SINGLE",
                        label: "Single",
                      },
                      {
                        value: "MARRIED",
                        label: "Married",
                      },
                      {
                        value: "DIVORCED",
                        label: "Divorced",
                      },
                      {
                        value: "WIDOWED",
                        label: "Widowed",
                      },
                    ]}
                  />

                  <SelectField
                    label="Blood group *"
                    value={form.bloodGroup ?? ""}
                    onChange={(value) => setField("bloodGroup", value)}
                    options={[
                      { value: "", label: "Select blood group" },
                      ...["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(
                        (value) => ({ value, label: value }),
                      ),
                    ]}
                  />

                  <TextField
                    label="Nationality"
                    value={form.nationality ?? ""}
                    onChange={(value) => setField("nationality", value)}
                  />
                </div>
              </FormSection>

              {/* Contact information — one tab = one section */}
              <FormSection
                number="2"
                title="Contact information"
                description="Official and personal contact details, addresses and emergency contacts"
                icon={<UserRound size={19} />}
                className={activeTab === "CONTACT" ? "" : "hidden"}
                tab="CONTACT"
                action={
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={addEmergencyContact}
                  >
                    <Plus size={15} />
                    Add emergency contact
                  </button>
                }
              >
                <div className="space-y-8">
                  {/* Contact details */}
                  <div>
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Contact details
                    </h3>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Official and personal email and phone numbers.
                    </p>

                    <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      <TextField
                        label="Official email *"
                        type="email"
                        value={form.officialEmail}
                        onChange={(value) => setField("officialEmail", value)}
                      />

                      <TextField
                        label="Personal email *"
                        type="email"
                        value={form.personalEmail ?? ""}
                        onChange={(value) => setField("personalEmail", value)}
                      />

                      <TextField
                        label="Phone"
                        value={form.phone ?? ""}
                        onChange={(value) => setField("phone", value)}
                      />

                      <TextField
                        label="Alternate phone"
                        value={form.alternatePhone ?? ""}
                        onChange={(value) => setField("alternatePhone", value)}
                      />
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-7 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">
                        <MapPin size={17} />
                      </div>
                      <div>
                        <h3 className="text-base font-black text-slate-900 dark:text-white">
                          Address information
                        </h3>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          Current and permanent address.
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-5 lg:grid-cols-2">
                      {form.addresses.map((address, index) => (
                        <div
                          key={`${address.addressType}-${index}`}
                          className="rounded-3xl border border-slate-200 bg-slate-50/60 p-5 dark:border-slate-700 dark:bg-slate-800/50"
                        >
                          <div className="mb-4 flex items-center justify-between">
                            <div>
                              <div className="font-bold text-slate-800 dark:text-white">
                                {address.addressType} address
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {address.primary
                                  ? "Primary contact address"
                                  : "Secondary address"}
                              </div>
                            </div>
                          </div>

                          <div className="grid gap-4 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <TextField
                                label="Address line 1"
                                value={address.addressLine1 ?? ""}
                                onChange={(value) =>
                                  updateAddress(index, "addressLine1", value)
                                }
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <TextField
                                label="Address line 2"
                                value={address.addressLine2 ?? ""}
                                onChange={(value) =>
                                  updateAddress(index, "addressLine2", value)
                                }
                              />
                            </div>

                            <TextField
                              label="City"
                              value={address.city ?? ""}
                              onChange={(value) =>
                                updateAddress(index, "city", value)
                              }
                            />

                            <TextField
                              label="State"
                              value={address.state ?? ""}
                              onChange={(value) =>
                                updateAddress(index, "state", value)
                              }
                            />

                            <TextField
                              label="Postal code"
                              value={address.postalCode ?? ""}
                              onChange={(value) =>
                                updateAddress(index, "postalCode", value)
                              }
                            />

                            <TextField
                              label="Country"
                              value={address.country ?? ""}
                              onChange={(value) =>
                                updateAddress(index, "country", value)
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-slate-200 pt-7 dark:border-slate-800">
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Emergency contacts
                    </h3>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      People HR can contact in an emergency.
                    </p>

                    <div className="mt-4 space-y-4">
                      {form.emergencyContacts.map((contact, index) => (
                        <div
                          key={index}
                          className="rounded-3xl border border-slate-200 bg-slate-50/60 p-5 dark:border-slate-700 dark:bg-slate-800/50"
                        >
                          <div className="mb-4 flex items-center justify-between gap-3">
                            <b className="text-slate-800 dark:text-white">
                              Contact {index + 1}
                            </b>

                            {form.emergencyContacts.length > 1 && (
                              <button
                                type="button"
                                aria-label="Remove emergency contact"
                                className="grid h-9 w-9 place-items-center rounded-xl bg-rose-50 text-rose-500 transition hover:bg-rose-100"
                                onClick={() => removeEmergencyContact(index)}
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>

                          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            <TextField
                              label="Name *"
                              value={contact.name}
                              onChange={(value) =>
                                updateEmergencyContact(index, "name", value)
                              }
                            />

                            <TextField
                              label="Relationship"
                              value={contact.relationship ?? ""}
                              onChange={(value) =>
                                updateEmergencyContact(
                                  index,
                                  "relationship",
                                  value,
                                )
                              }
                            />

                            <TextField
                              label="Phone *"
                              value={contact.phone}
                              onChange={(value) =>
                                updateEmergencyContact(index, "phone", value)
                              }
                            />

                            <TextField
                              label="Alternate phone"
                              value={contact.alternatePhone ?? ""}
                              onChange={(value) =>
                                updateEmergencyContact(
                                  index,
                                  "alternatePhone",
                                  value,
                                )
                              }
                            />

                            <TextField
                              label="Email"
                              type="email"
                              value={contact.email ?? ""}
                              onChange={(value) =>
                                updateEmergencyContact(index, "email", value)
                              }
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </FormSection>
            </div>
          )}

          {renderAllSections && activeTab === "WORK" && (
            <div>
              {/* Employment */}
              <FormSection
                number="3"
                title="Work information"
                description="Department, designation, manager, shift and work arrangement"
                icon={<ShieldCheck size={19} />}
              >
                <div
                  className="
                grid

                gap-4

                md:grid-cols-2
                lg:grid-cols-3
              "
                >
                  {/* HRMS application role is managed in Work Information, not Personal Details. */}
                  {(!editing || canManageSensitive) && (
                    <SelectField
                      label="Application role *"
                      value={
                        effectiveRole === "MANAGER" ? "EMPLOYEE" : form.role
                      }
                      onChange={(value) => {
                        const nextRole = value as Role;
                        setForm((current) => ({
                          ...current,
                          role: nextRole,
                          managedDepartmentIds:
                            nextRole === "MANAGER"
                              ? (current.managedDepartmentIds ?? [])
                              : [],
                        }));
                      }}
                      options={roleOptions}
                    />
                  )}

                  <ObjectSelect
                    label="Department"
                    value={form.employment.departmentId}
                    onChange={(value) =>
                      setForm((current) => ({
                        ...current,
                        employment: {
                          ...current.employment,
                          departmentId: value,
                          designationId: null,
                          levelId: null,
                          managerId: null,
                        },
                        additionalDepartmentIds: (
                          current.additionalDepartmentIds ?? []
                        ).filter((departmentId) => departmentId !== value),
                      }))
                    }
                    options={availableDepartments.map((department) => ({
                      id: department.id,

                      label: department.departmentName,
                    }))}
                  />

                  <ObjectSelect
                    label="Designation"
                    value={form.employment.designationId}
                    onChange={(value) => {
                      const selected = designations.find(
                        (item) => item.id === value,
                      );
                      const derivedLevelId =
                        selected?.minimumLevelId ??
                        selected?.maximumLevelId ??
                        null;
                      setForm((current) => ({
                        ...current,
                        employment: {
                          ...current.employment,
                          designationId: value,
                          levelId: derivedLevelId,
                          managerId: null,
                        },
                      }));
                    }}
                    options={filteredDesignations.map((designation) => ({
                      id: designation.id,

                      label: designation.designationName,
                    }))}
                  />

                  <div>
                    <label className="label">Employee level</label>
                    <div className="input min-h-[44px] flex items-center bg-slate-50 text-slate-700 dark:bg-slate-900 dark:text-slate-200">
                      {selectedDesignation?.minimumLevelCode
                        ? `${selectedDesignation.minimumLevelCode} · ${selectedDesignation.minimumLevelName ?? ""}`
                        : selectedDesignation?.maximumLevelCode
                          ? `${selectedDesignation.maximumLevelCode} · ${selectedDesignation.maximumLevelName ?? ""}`
                          : "Select a designation to derive the level"}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Level is assigned automatically from the designation and
                      cannot conflict with the job title.
                    </p>
                  </div>
                  <div className="md:col-span-2 lg:col-span-3">
                    <DepartmentMultiSelect
                      label="Additional departments"
                      description="Primary Department stays official. Add only the extra departments where this employee also works."
                      departments={availableDepartments.filter(
                        (department) =>
                          department.id !== form.employment.departmentId,
                      )}
                      selectedIds={form.additionalDepartmentIds ?? []}
                      onChange={(ids) =>
                        setForm((current) => ({
                          ...current,
                          additionalDepartmentIds: ids,
                        }))
                      }
                    />
                  </div>

                  <ObjectSelect
                    label="Reporting manager"
                    value={form.employment.managerId}
                    onChange={(value) => setEmployment("managerId", value)}
                    options={managerOptions.map((manager) => ({
                      id: manager.id,

                      label: `${manager.fullName} · ${manager.designationName ?? "Manager"} · ${manager.levelCode ?? "Level not set"}${manager.departmentName ? ` · ${manager.departmentName}` : ""}`,
                    }))}
                  />

                  <ObjectSelect
                    label="Shift"
                    value={form.employment.shiftId}
                    onChange={(value) => setEmployment("shiftId", value)}
                    options={shifts.map((shift) => ({
                      id: shift.id,

                      label: shift.name,
                    }))}
                  />

                  <SelectField
                    label="Employment type"
                    value={form.employment.employmentType}
                    onChange={(value) => setEmployment("employmentType", value)}
                    options={[
                      {
                        value: "FULL_TIME",
                        label: "Full time",
                      },
                      {
                        value: "PART_TIME",
                        label: "Part time",
                      },
                      {
                        value: "CONTRACT",
                        label: "Contract",
                      },
                      {
                        value: "INTERN",
                        label: "Intern",
                      },
                    ]}
                  />

                  <SelectField
                    label="Work mode"
                    value={form.employment.workMode ?? ""}
                    onChange={(value) => setEmployment("workMode", value)}
                    options={[
                      {
                        value: "OFFICE",
                        label: "Office",
                      },
                      {
                        value: "REMOTE",
                        label: "Remote",
                      },
                      {
                        value: "HYBRID",
                        label: "Hybrid",
                      },
                    ]}
                  />

                  <TextField
                    label="Joining date *"
                    type="date"
                    value={form.employment.joiningDate}
                    onChange={(value) => setEmployment("joiningDate", value)}
                  />

                  <TextField
                    label="Confirmation date"
                    type="date"
                    value={form.employment.confirmationDate ?? ""}
                    onChange={(value) =>
                      setEmployment("confirmationDate", value)
                    }
                  />

                  <TextField
                    label="Work location"
                    value={form.employment.workLocation ?? ""}
                    onChange={(value) => setEmployment("workLocation", value)}
                  />

                  <NumberField
                    label="Probation (months)"
                    value={form.employment.probationPeriod ?? 0}
                    onChange={(value) =>
                      setEmployment("probationPeriod", value)
                    }
                  />

                  <NumberField
                    label="Notice period (days)"
                    value={form.employment.noticePeriod ?? 0}
                    onChange={(value) => setEmployment("noticePeriod", value)}
                  />
                </div>
              </FormSection>
            </div>
          )}

          {renderAllSections && activeTab === "BANK" && (
            <div>
              {canManageSensitive && (
                <FormSection
                  number="4"
                  title="Bank accounts"
                  description="Add salary-payment bank details while creating or editing the employee"
                  icon={<Landmark size={19} />}
                  action={
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={addPendingBankAccount}
                    >
                      <Plus size={15} />
                      Add bank account
                    </button>
                  }
                >
                  {editing && bankAccounts.length > 0 && (
                    <div
                      className="
                      mb-5
                      grid
                      gap-3

                      md:grid-cols-2
                    "
                    >
                      {bankAccounts.map((account) => (
                        <div
                          key={account.id}
                          className="
                            rounded-2xl
                            border
                            border-slate-200
                            bg-slate-50/60
                            p-4

                            dark:border-slate-700
                            dark:bg-slate-800/50
                          "
                        >
                          <div
                            className="
                              flex
                              items-start
                              justify-between

                              gap-3
                            "
                          >
                            <div>
                              <p
                                className="
                                  font-bold
                                  text-slate-900

                                  dark:text-white
                                "
                              >
                                {account.bankName}
                              </p>

                              <p
                                className="
                                  mt-1
                                  font-mono
                                  text-sm
                                  text-slate-600

                                  dark:text-slate-300
                                "
                              >
                                {account.maskedAccountNumber}
                              </p>

                              <p
                                className="
                                  mt-1
                                  text-xs
                                  text-slate-500
                                "
                              >
                                {account.accountHolderName}
                                {" - "}
                                {account.accountType}
                                {" · IFSC "}
                                {account.ifscCode}
                              </p>
                            </div>

                            <div
                              className="
                                flex
                                items-center

                                gap-2
                              "
                            >
                              {account.primary && (
                                <span
                                  className="
                                    badge
                                    bg-emerald-50
                                    text-emerald-700
                                  "
                                >
                                  PRIMARY
                                </span>
                              )}

                              <button
                                type="button"
                                className="
                                  icon-button
                                  text-rose-600
                                "
                                title="Delete bank account"
                                onClick={() => setBankToDelete(account)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div
                    className="
                  space-y-4
                "
                  >
                    {pendingBankAccounts.map((account, index) => (
                      <div
                        key={account.key}
                        className="
                        rounded-3xl
                        border
                        border-slate-200
                        bg-slate-50/60
                        p-5

                        dark:border-slate-700
                        dark:bg-slate-800/50
                      "
                      >
                        <div
                          className="
                          mb-4
                          flex
                          items-center
                          justify-between

                          gap-3
                        "
                        >
                          <div>
                            <b
                              className="
                              text-slate-800

                              dark:text-white
                            "
                            >
                              New bank account {index + 1}
                            </b>

                            <p
                              className="
                              mt-1
                              text-xs
                              text-slate-500
                            "
                            >
                              Leave this block empty if you do not want to add a
                              bank account now.
                            </p>
                          </div>

                          {pendingBankAccounts.length > 1 && (
                            <button
                              type="button"
                              className="
                              icon-button
                              text-rose-600
                            "
                              aria-label="Remove new bank account"
                              onClick={() =>
                                removePendingBankAccount(account.key)
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>

                        <div
                          className="
                          grid
                          gap-4

                          md:grid-cols-2
                          xl:grid-cols-3
                        "
                        >
                          <div>
                            <TextField
                              label="Account holder name"
                              value={bankHolderName(account)}
                              onChange={(value) =>
                                updatePendingBankAccount(
                                  account.key,
                                  "accountHolderName",
                                  value,
                                )
                              }
                            />
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <span className="text-xs text-slate-500">
                                Suggested from employee name. You can edit it.
                              </span>
                              {account.accountHolderNameEdited && (
                                <button
                                  type="button"
                                  className="text-xs text-indigo-600 hover:underline"
                                  onClick={() =>
                                    setPendingBankAccounts((current) =>
                                      current.map((item) =>
                                        item.key === account.key
                                          ? {
                                              ...item,
                                              accountHolderName: "",
                                              accountHolderNameEdited: false,
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                >
                                  Use employee name
                                </button>
                              )}
                            </div>
                          </div>

                          <TextField
                            label="Bank name"
                            value={account.bankName}
                            onChange={(value) =>
                              updatePendingBankAccount(
                                account.key,
                                "bankName",
                                value,
                              )
                            }
                          />

                          <TextField
                            label="Account number"
                            value={account.accountNumber}
                            onChange={(value) =>
                              updatePendingBankAccount(
                                account.key,
                                "accountNumber",
                                value,
                              )
                            }
                          />

                          <TextField
                            label="IFSC"
                            value={account.ifscCode}
                            onChange={(value) =>
                              updatePendingBankAccount(
                                account.key,
                                "ifscCode",
                                value.toUpperCase(),
                              )
                            }
                          />

                          <TextField
                            label="Branch"
                            value={account.branchName}
                            onChange={(value) =>
                              updatePendingBankAccount(
                                account.key,
                                "branchName",
                                value,
                              )
                            }
                          />

                          <SelectField
                            label="Account type"
                            value={account.accountType}
                            onChange={(value) =>
                              updatePendingBankAccount(
                                account.key,
                                "accountType",
                                value,
                              )
                            }
                            options={[
                              {
                                value: "SAVINGS",
                                label: "Savings",
                              },
                              {
                                value: "CURRENT",
                                label: "Current",
                              },
                            ]}
                          />
                        </div>

                        <label
                          className="
                          mt-4
                          flex
                          items-center

                          gap-2

                          text-sm
                          font-semibold
                          text-slate-700

                          dark:text-slate-200
                        "
                        >
                          <input
                            type="checkbox"
                            checked={account.primary}
                            onChange={(event) => {
                              const checked = event.target.checked;

                              setPendingBankAccounts((current) =>
                                current.map((candidate) => ({
                                  ...candidate,
                                  primary:
                                    candidate.key === account.key
                                      ? checked
                                      : checked
                                        ? false
                                        : candidate.primary,
                                })),
                              );
                            }}
                          />
                          Primary salary account
                        </label>
                      </div>
                    ))}
                  </div>
                </FormSection>
              )}
            </div>
          )}

          {renderAllSections && activeTab === "PF_TAX" && (
            <div>
              <FormSection
                number="5"
                title="PF / ESI / PT"
                description="Employee statutory identities and Professional Tax setup."
                icon={<ShieldCheck size={19} />}
              >
                {canManageSensitive ? (
                  <div className="grid gap-5">
                    <section className="rounded-3xl border border-slate-200 p-5 dark:border-slate-700">
                      <div className="flex items-center gap-2">
                        <ShieldCheck size={18} className="text-emerald-600" />
                        <div>
                          <h2 className="font-black text-slate-900 dark:text-white">
                            PF / EPS
                          </h2>
                          <p className="mt-1 text-xs text-slate-500">
                            Employee PF identity only. PF/EPS rates and PF
                            calculation basis are configured centrally from
                            Payroll → Deductions.
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 grid gap-4 md:grid-cols-2">
                        <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3 dark:border-slate-700">
                          <span className="text-sm font-semibold">
                            PF Applicable
                          </span>
                          <input
                            type="checkbox"
                            className="h-5 w-5"
                            checked={statutoryDetails.pfApplicable}
                            onChange={(event) => {
                              const checked = event.target.checked;
                              setStatutoryDetails({
                                ...statutoryDetails,
                                pfApplicable: checked,
                                epsApplicable: checked
                                  ? statutoryDetails.epsApplicable
                                  : false,
                              });
                            }}
                          />
                        </label>

                        <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3 dark:border-slate-700">
                          <span className="text-sm font-semibold">
                            EPS Applicable
                          </span>
                          <input
                            type="checkbox"
                            className="h-5 w-5"
                            checked={statutoryDetails.epsApplicable}
                            onChange={(event) => {
                              const checked = event.target.checked;
                              setStatutoryDetails({
                                ...statutoryDetails,
                                // EPS is an employer PF split, so enabling EPS also enables PF.
                                pfApplicable: checked
                                  ? true
                                  : statutoryDetails.pfApplicable,
                                epsApplicable: checked,
                              });
                            }}
                          />
                        </label>

                        <TextField
                          label="UAN"
                          value={statutoryDetails.uan}
                          placeholder="Enter UAN"
                          onChange={(value) =>
                            setStatutoryDetails({
                              ...statutoryDetails,
                              uan: value,
                            })
                          }
                        />

                        <TextField
                          label="PF Member ID"
                          value={statutoryDetails.pfMemberId}
                          placeholder="Enter PF member ID / PF number"
                          onChange={(value) =>
                            setStatutoryDetails({
                              ...statutoryDetails,
                              pfMemberId: value,
                            })
                          }
                        />

                        <TextField
                          label="EPS Number"
                          value={statutoryDetails.epsNumber}
                          placeholder="Enter EPS / pension number"
                          onChange={(value) =>
                            setStatutoryDetails({
                              ...statutoryDetails,
                              epsNumber: value,
                            })
                          }
                        />

                        <TextField
                          label="PF Joining Date"
                          type="date"
                          value={statutoryDetails.pfJoiningDate}
                          onChange={(value) =>
                            setStatutoryDetails({
                              ...statutoryDetails,
                              pfJoiningDate: value,
                            })
                          }
                        />

                        <TextField
                          label="EPS Joining Date"
                          type="date"
                          value={statutoryDetails.epsJoiningDate}
                          onChange={(value) =>
                            setStatutoryDetails({
                              ...statutoryDetails,
                              epsJoiningDate: value,
                            })
                          }
                        />

                        <TextField
                          label="Effective From"
                          type="date"
                          value={statutoryDetails.effectiveFrom}
                          onChange={(value) =>
                            setStatutoryDetails({
                              ...statutoryDetails,
                              effectiveFrom: value,
                            })
                          }
                        />
                      </div>

                      {editing && (
                        <p className="mt-4 text-xs text-slate-500">
                          Leave UAN, PF Member ID or EPS Number blank to keep
                          the existing saved value.
                        </p>
                      )}
                    </section>

                    <section className="rounded-3xl border border-slate-200 p-5 dark:border-slate-700">
                      <div className="flex items-center gap-2">
                        <ShieldCheck size={18} className="text-blue-600" />
                        <div>
                          <h2 className="font-black text-slate-900 dark:text-white">
                            ESI
                          </h2>
                          <p className="mt-1 text-xs text-slate-500">
                            Employee ESI/IP identity. ESI rates and the monthly
                            eligibility limit are configured from Payroll →
                            Deductions.
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 grid gap-4 md:grid-cols-2">
                        <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3 dark:border-slate-700">
                          <span className="text-sm font-semibold">
                            ESI Applicable
                          </span>
                          <input
                            type="checkbox"
                            className="h-5 w-5"
                            checked={statutoryDetails.esiApplicable}
                            onChange={(event) =>
                              setStatutoryDetails({
                                ...statutoryDetails,
                                esiApplicable: event.target.checked,
                              })
                            }
                          />
                        </label>

                        <TextField
                          label="ESI / IP Number"
                          value={statutoryDetails.esiIpNumber}
                          placeholder="Enter ESI / IP number"
                          onChange={(value) =>
                            setStatutoryDetails({
                              ...statutoryDetails,
                              esiIpNumber: value,
                            })
                          }
                        />

                        <TextField
                          label="ESI Joining Date"
                          type="date"
                          value={statutoryDetails.esiJoiningDate}
                          onChange={(value) =>
                            setStatutoryDetails({
                              ...statutoryDetails,
                              esiJoiningDate: value,
                            })
                          }
                        />
                      </div>

                      {editing && (
                        <p className="mt-4 text-xs text-slate-500">
                          Leave ESI/IP Number blank to keep the existing saved
                          value.
                        </p>
                      )}
                    </section>

                    <section className="rounded-3xl border border-slate-200 p-5 dark:border-slate-700">
                      <div className="flex items-center gap-2">
                        <BadgeIndianRupee
                          size={18}
                          className="text-violet-600"
                        />
                        <h2 className="font-black text-slate-900 dark:text-white">
                          Professional Tax
                        </h2>
                      </div>

                      <div className="mt-5 grid gap-4 md:grid-cols-2">
                        <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3 dark:border-slate-700">
                          <span className="text-sm font-semibold">
                            PT Applicable
                          </span>
                          <input
                            type="checkbox"
                            className="h-5 w-5"
                            checked={statutoryDetails.professionalTaxApplicable}
                            onChange={(event) =>
                              setStatutoryDetails({
                                ...statutoryDetails,
                                professionalTaxApplicable: event.target.checked,
                              })
                            }
                          />
                        </label>

                        <SearchablePtStateField
                          label="PT State"
                          value={statutoryDetails.professionalTaxStateCode}
                          options={PROFESSIONAL_TAX_STATE_OPTIONS}
                          onChange={(value) =>
                            setStatutoryDetails((previous) => ({
                              ...previous,
                              professionalTaxStateCode: value,
                            }))
                          }
                        />
                      </div>
                    </section>
                  </div>
                ) : (
                  <div className="rounded-3xl border border-dashed border-slate-300 p-6 text-sm text-slate-500 dark:border-slate-700">
                    PF and ESI information is available to HR/Admin.
                  </div>
                )}
              </FormSection>
            </div>
          )}

          {(payrollContractMode ||
            (renderAllSections && activeTab === "SALARY")) && (
            <div className="contents">
              {canManageSensitive && (
                <FormSection
                  number="6"
                  title="Salary & CTC"
                  description="Manage salary components, CTC and employment contract."
                  icon={<BadgeIndianRupee size={19} />}
                >
                  <div>
                    <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
                      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-black text-slate-900 dark:text-white">
                            Salary & CTC
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {editing
                              ? "Basic salary, allowances and deductions are editable here. Saving on the current Effective From date corrects that revision if payroll has not used it; choosing a later date creates a new revision."
                              : "Configure the employee's initial salary structure."}
                          </p>
                        </div>
                        <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-black text-violet-700 dark:bg-violet-500/10 dark:text-violet-300">
                          {editing ? "Editable salary" : "Initial salary"}
                        </span>
                      </div>

                      {editing && currentSalary && (
                        <div className="mb-4 grid grid-cols-2 gap-3 rounded-2xl bg-emerald-50 p-4 text-sm dark:bg-emerald-950/20">
                          <div>
                            <span className="text-slate-500">Basic</span>
                            <strong className="block">
                              ₹
                              {Number(currentSalary.basicSalary).toLocaleString(
                                "en-IN",
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-500">Gross</span>
                            <strong className="block">
                              ₹
                              {Number(currentSalary.grossSalary).toLocaleString(
                                "en-IN",
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-500">Monthly CTC</span>
                            <strong className="block">
                              ₹
                              {Number(currentSalary.monthlyCtc).toLocaleString(
                                "en-IN",
                              )}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-500">Est. net</span>
                            <strong className="block">
                              ₹
                              {Number(currentSalary.netSalary).toLocaleString(
                                "en-IN",
                              )}
                            </strong>
                          </div>
                        </div>
                      )}

                      {salarySetupEnabled ? (
                        <div className="space-y-4">
                          {editing && (
                            <div className="rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-xs text-violet-800 dark:border-violet-900/50 dark:bg-violet-950/20 dark:text-violet-200">
                              Use the current Effective From date to correct
                              this salary revision. In test-data mode HR/Admin
                              may create a backdated revision; affected
                              calculated payroll will be marked for
                              recalculation. Revisions already used in payroll
                              remain immutable.
                            </div>
                          )}
                          <div className="grid gap-3 sm:grid-cols-2">
                            <TextField
                              label="Effective from *"
                              type="date"
                              value={salaryEffectiveFrom}
                              onChange={(value) => {
                                setSalaryEffectiveFrom(value);
                                setSalaryDirty(true);
                              }}
                            />
                            <TextField
                              label="Basic salary *"
                              type="number"
                              value={salaryBasic}
                              onChange={(value) => {
                                setSalaryBasic(value);
                                setSalaryDirty(true);
                              }}
                            />

                            <label>
                              <span className="label">Tax regime *</span>
                              <select
                                className="select"
                                value={selectedTaxRegimeId || ""}
                                disabled={!taxConfiguration}
                                onChange={(event) =>
                                  setSelectedTaxRegimeId(
                                    Number(event.target.value),
                                  )
                                }
                              >
                                <option value="">
                                  {taxConfiguration
                                    ? "Select tax regime"
                                    : "Tax configuration not available"}
                                </option>
                                {(taxConfiguration?.regimes ?? [])
                                  .filter(
                                    (regime) =>
                                      regime.status.toUpperCase() === "ACTIVE",
                                  )
                                  .map((regime) => (
                                    <option key={regime.id} value={regime.id}>
                                      {regime.name} ({regime.code})
                                    </option>
                                  ))}
                              </select>
                            </label>

                            <SelectField
                              label="Pay frequency"
                              value={salaryPayFrequency}
                              onChange={(value) => {
                                setSalaryPayFrequency(value);
                                setSalaryDirty(true);
                              }}
                              options={[{ value: "MONTHLY", label: "Monthly" }]}
                            />
                            <SelectField
                              label="Currency"
                              value={salaryCurrency}
                              onChange={(value) => {
                                setSalaryCurrency(value);
                                setSalaryDirty(true);
                              }}
                              options={[
                                { value: "INR", label: "INR - Indian Rupee" },
                              ]}
                            />
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => setPayrollCreateKind("ALLOWANCE")}
                            >
                              + Create Allowance
                            </button>
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => setPayrollCreateKind("DEDUCTION")}
                            >
                              + Create Deduction
                            </button>
                          </div>
                          {payrollSyncNotice && (
                            <p className="text-sm text-emerald-700">
                              {payrollSyncNotice}
                            </p>
                          )}
                          {payrollCreateKind && (
                            <div
                              className="fixed inset-0 z-[100] overflow-y-auto bg-black/60 p-4"
                              role="dialog"
                              aria-modal="true"
                              aria-label="Create payroll component"
                            >
                              <div className="mx-auto max-w-6xl rounded-2xl bg-white p-5 text-slate-900 shadow-xl dark:bg-slate-950 dark:text-white">
                                <div className="mb-4 flex items-center justify-between">
                                  <h3 className="font-bold">
                                    Create{" "}
                                    {payrollCreateKind === "ALLOWANCE"
                                      ? "Allowance"
                                      : "Deduction"}{" "}
                                    in Payroll Settings
                                  </h3>
                                  <button
                                    type="button"
                                    className="btn-secondary"
                                    onClick={() => setPayrollCreateKind(null)}
                                  >
                                    Close
                                  </button>
                                </div>
                                <CustomPayrollComponentManager
                                  kind={payrollCreateKind}
                                  embedded
                                  onSaved={async (component) => {
                                    try {
                                      await refreshPayrollComponents();
                                      if (
                                        component.status === "ACTIVE" &&
                                        component.scheduleType !== "ONE_TIME"
                                      ) {
                                        setSalaryComponentValues((current) => ({
                                          ...current,
                                          [component.id]:
                                            component.defaultPercentage !=
                                              null &&
                                            component.calculationType ===
                                              "PERCENTAGE"
                                              ? String(
                                                  component.defaultPercentage,
                                                )
                                              : component.fixedAmount != null
                                                ? String(component.fixedAmount)
                                                : "",
                                        }));
                                        setSalaryDirty(true);
                                      }
                                      setPayrollSyncNotice(
                                        `${component.name} saved in Payroll Settings.`,
                                      );
                                      setPayrollCreateKind(null);
                                    } catch (error) {
                                      setPayrollSyncNotice(
                                        "Saved in Payroll Settings, but refresh failed. Reload the page to see it.",
                                      );
                                    }
                                  }}
                                />
                              </div>
                            </div>
                          )}

                          <SalaryComponentBox
                            title="Allowances / earnings"
                            addLabel="+ Add allowance"
                            emptyText="No allowance added to this salary structure."
                            components={applicableSalaryComponents.filter(
                              (component) =>
                                component.componentType === "EARNING",
                            )}
                            values={salaryComponentValues}
                            setValues={updateSalaryComponentValues}
                          />
                          <SalaryComponentBox
                            title="Employee deductions"
                            addLabel="+ Add deduction"
                            emptyText="No other deduction added."
                            components={applicableSalaryComponents.filter(
                              (component) =>
                                component.componentType === "DEDUCTION",
                            )}
                            values={salaryComponentValues}
                            setValues={updateSalaryComponentValues}
                          />

                          <SalaryComponentBox
                            title="Employer contributions"
                            addLabel="+ Add employer contribution"
                            emptyText="No employer contribution added."
                            components={applicableSalaryComponents.filter(
                              (component) =>
                                component.componentType ===
                                "EMPLOYER_CONTRIBUTION",
                            )}
                            values={salaryComponentValues}
                            setValues={updateSalaryComponentValues}
                          />

                          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm lg:grid-cols-3 dark:border-slate-200 dark:bg-white dark:text-slate-900">
                            <SalaryPreview
                              label="Gross"
                              value={salaryPreview.gross}
                            />
                            <SalaryPreview
                              label="Deductions"
                              value={statutorySalaryPreview.deductionsBeforeTds}
                            />
                            <SalaryPreview
                              label="Net before TDS"
                              value={statutorySalaryPreview.netBeforeTds}
                            />
                            <SalaryPreview
                              label="Monthly CTC"
                              value={statutorySalaryPreview.estimatedMonthlyCtc}
                            />
                            <SalaryPreview
                              label="Annual CTC"
                              value={statutorySalaryPreview.estimatedAnnualCtc}
                            />
                          </div>
                        </div>
                      ) : (
                        <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-900">
                          Existing salary history is kept unchanged.
                        </p>
                      )}
                    </section>

                    <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
                      <p className="mb-3 font-black text-slate-900 dark:text-white">
                        Statutory deductions
                      </p>

                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        <SimpleAmountRow
                          label="PF"
                          value={
                            statutoryDetails.pfApplicable
                              ? `₹${statutorySalaryPreview.employeePf.toLocaleString(
                                  "en-IN",
                                  {
                                    maximumFractionDigits: 2,
                                  },
                                )}`
                              : "Not applicable"
                          }
                        />

                        <SimpleAmountRow
                          label="ESI"
                          value={
                            !statutoryDetails.esiApplicable
                              ? "Not applicable"
                              : statutorySalaryPreview.esiEligible
                                ? `₹${statutorySalaryPreview.employeeEsi.toLocaleString(
                                    "en-IN",
                                    {
                                      maximumFractionDigits: 2,
                                    },
                                  )}`
                                : "Not eligible"
                          }
                        />

                        <SimpleAmountRow
                          label="TDS"
                          value={
                            selectedTaxRegime
                              ? selectedTaxRegime.name
                              : "Select regime"
                          }
                        />

                        <SimpleAmountRow
                          label="Cess"
                          value={
                            selectedTaxRegime
                              ? `${selectedTaxRegime.cessRate}%`
                              : "—"
                          }
                        />
                      </div>
                    </section>

                    <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
                      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-black text-slate-900 dark:text-white">
                            Employee Contract
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {editing
                              ? "Create a new contract or edit an existing contract for this employee."
                              : "Create the first contract together with the employee and salary setup."}
                          </p>
                        </div>
                        <button
                          type="button"
                          className={
                            contractSetupEnabled
                              ? "btn-secondary"
                              : "btn-primary"
                          }
                          onClick={() => {
                            if (contractSetupEnabled) {
                              setContractSetupEnabled(false);
                              resetContractEditor();
                            } else {
                              resetContractEditor();
                              setContractSetupEnabled(true);
                            }
                          }}
                        >
                          {contractSetupEnabled
                            ? "Cancel contract"
                            : editing
                              ? "+ New contract"
                              : "+ Configure contract"}
                        </button>
                      </div>

                      {contractSetupEnabled && (
                        <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900 sm:grid-cols-2">
                          <TextField
                            label="Contract reference"
                            value={
                              editingContractId
                                ? (employeeContracts.find(
                                    (row) => row.id === editingContractId,
                                  )?.contractCode ?? "")
                                : "Auto generated on save"
                            }
                            disabled
                            onChange={() => undefined}
                          />
                          <SelectField
                            label="Contract type *"
                            value={contractType}
                            onChange={setContractType}
                            options={[
                              { value: "PERMANENT", label: "Permanent" },
                              { value: "FIXED_TERM", label: "Fixed term" },
                              { value: "PROBATION", label: "Probation" },
                              { value: "INTERN", label: "Intern" },
                              { value: "CONSULTANT", label: "Consultant" },
                              { value: "TEMPORARY", label: "Temporary" },
                            ]}
                          />
                          <SelectField
                            label="Contract status *"
                            value={contractStatus}
                            onChange={setContractStatus}
                            options={[
                              { value: "ACTIVE", label: "Active" },
                              { value: "DRAFT", label: "Draft" },
                              { value: "INACTIVE", label: "Inactive" },
                              { value: "EXPIRED", label: "Expired" },
                              { value: "TERMINATED", label: "Terminated" },
                            ]}
                          />
                          <SelectField
                            label="Wage type"
                            value={contractWageType}
                            onChange={(value) =>
                              setContractWageType(
                                value as "MONTHLY" | "DAILY" | "HOURLY",
                              )
                            }
                            options={[
                              { value: "MONTHLY", label: "Monthly" },
                              { value: "DAILY", label: "Daily" },
                              { value: "HOURLY", label: "Hourly" },
                            ]}
                          />
                          <SelectField
                            label="Daily calculation"
                            value={contractDailyCalculationMethod}
                            onChange={(value) =>
                              setContractDailyCalculationMethod(
                                value as
                                  "WORKING_DAYS" | "CALENDAR_DAYS" | "FIXED_30",
                              )
                            }
                            options={[
                              { value: "WORKING_DAYS", label: "Working days" },
                              {
                                value: "CALENDAR_DAYS",
                                label: "Calendar days",
                              },
                              { value: "FIXED_30", label: "Fixed 30 days" },
                            ]}
                          />
                          {contractDailyCalculationMethod ===
                            "WORKING_DAYS" && (
                            <TextField
                              label="Working days / month"
                              type="number"
                              value={contractWorkingDaysPerMonth}
                              onChange={setContractWorkingDaysPerMonth}
                            />
                          )}
                          <TextField
                            label="Hours / day"
                            type="number"
                            value={contractHoursPerDay}
                            onChange={setContractHoursPerDay}
                          />
                          <TextField
                            label="Start date *"
                            type="date"
                            value={contractStartDate}
                            onChange={setContractStartDate}
                          />
                          <TextField
                            label="End date"
                            type="date"
                            value={contractEndDate}
                            onChange={setContractEndDate}
                          />
                          <label className="sm:col-span-2">
                            <span className="label">Notes</span>
                            <textarea
                              className="input min-h-24 w-full resize-y"
                              value={contractNotes}
                              onChange={(event) =>
                                setContractNotes(event.target.value)
                              }
                              placeholder="Probation terms, notice terms, renewal note, or other contract details"
                            />
                          </label>

                          <label className="sm:col-span-2">
                            <span className="label">
                              Contract file (optional)
                            </span>
                            <input
                              className="input"
                              type="file"
                              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                              onChange={(event) =>
                                setContractFile(event.target.files?.[0] ?? null)
                              }
                            />
                            <span className="mt-1 block text-xs text-slate-500">
                              Optional. You can save the contract without
                              uploading a file.
                            </span>
                          </label>

                          <div className="sm:col-span-2 rounded-xl border border-violet-200 bg-violet-50 p-3 text-xs text-violet-800 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-200">
                            The contract will be linked automatically to the
                            salary revision saved from this form. Contract code
                            is generated by the backend.
                          </div>
                        </div>
                      )}

                      {editing && employeeContracts.length > 0 && (
                        <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                          <table className="w-full min-w-[640px] text-sm">
                            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-900">
                              <tr>
                                <th className="px-4 py-3">Contract</th>
                                <th className="px-4 py-3">Type</th>
                                <th className="px-4 py-3">Period</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">
                                  Actions
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {employeeContracts.map((contract) => (
                                <tr
                                  key={contract.id}
                                  className="border-t border-slate-100 dark:border-slate-800"
                                >
                                  <td className="px-4 py-3 font-semibold">
                                    {contract.contractCode}
                                  </td>
                                  <td className="px-4 py-3">
                                    {contract.contractType.replaceAll("_", " ")}
                                  </td>
                                  <td className="px-4 py-3">
                                    {contract.startDate} →{" "}
                                    {contract.endDate || "Open"}
                                  </td>
                                  <td className="px-4 py-3">
                                    {contract.status}
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="flex justify-end gap-2">
                                      <button
                                        type="button"
                                        className="btn-secondary px-3 py-2 text-xs"
                                        disabled={contractActionBusy}
                                        onClick={() => editContract(contract)}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-secondary px-3 py-2 text-xs"
                                        disabled={contractActionBusy}
                                        onClick={() =>
                                          void toggleContractStatus(contract)
                                        }
                                      >
                                        {contract.status === "ACTIVE"
                                          ? "Deactivate"
                                          : "Activate"}
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-secondary px-3 py-2 text-xs text-rose-600"
                                        disabled={contractActionBusy}
                                        onClick={() =>
                                          setContractToDelete(contract)
                                        }
                                      >
                                        Delete
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {editing &&
                        employeeContracts.length === 0 &&
                        !contractSetupEnabled && (
                          <p className="mt-4 rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">
                            No contract exists for this employee yet. Click{" "}
                            <strong>New contract</strong> to create one.
                          </p>
                        )}
                    </section>
                  </div>
                </FormSection>
              )}
            </div>
          )}

          {renderAllSections && activeTab === "PREVIOUS_TAX" && (
            <div className="space-y-4">
              {canManageSensitive ? (
                <FormSection
                  number="7"
                  title="Previous income / tax"
                  description="Use this only when the employee had taxable income before joining this company in the current tax year."
                  icon={<BadgeIndianRupee size={19} />}
                >
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField
                      label="Previous employer taxable income"
                      type="number"
                      value={previousEmployerIncome}
                      onChange={setPreviousEmployerIncome}
                      placeholder="0"
                    />

                    <TextField
                      label="Previous employer TDS"
                      type="number"
                      value={previousEmployerTds}
                      onChange={setPreviousEmployerTds}
                      placeholder="0"
                    />

                    <TextField
                      label="Other taxable income"
                      type="number"
                      value={otherTaxableIncome}
                      onChange={setOtherTaxableIncome}
                      placeholder="0"
                    />

                    <label>
                      <span className="label">Tax year</span>
                      <input
                        className="input"
                        value={taxConfiguration?.taxYear ?? "Current tax year"}
                        disabled
                      />
                    </label>

                    <label className="md:col-span-2">
                      <span className="label">Tax regime</span>
                      <select
                        className="select"
                        value={selectedTaxRegimeId || ""}
                        onChange={(event) =>
                          setSelectedTaxRegimeId(Number(event.target.value))
                        }
                        disabled={!taxConfiguration}
                      >
                        <option value="">Select tax regime</option>
                        {(taxConfiguration?.regimes ?? [])
                          .filter(
                            (regime) =>
                              regime.status.toUpperCase() === "ACTIVE",
                          )
                          .map((regime) => (
                            <option key={regime.id} value={regime.id}>
                              {regime.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>

                  <p className="mt-4 text-sm text-slate-500">
                    These values are used for TDS projection only. Current
                    salary, allowances and CTC stay in Salary & Contract. Upload
                    Form 16 or previous payslips from the Documents tab when
                    required.
                  </p>
                </FormSection>
              ) : (
                <p className="text-sm text-slate-500">
                  Previous income information is available to HR/Admin.
                </p>
              )}
            </div>
          )}

          {renderAllSections && activeTab === "DOCUMENTS" && (
            <div>
              {canManageSensitive && (
                <FormSection
                  number="8"
                  title="Employee documents"
                  description="JPG, PNG, PDF, DOC and DOCX only · Max 1 MB per file"
                  icon={<FileText size={19} />}
                >
                  {editing && employeeDocuments.length > 0 && (
                    <div className="mb-5 grid gap-3 md:grid-cols-2">
                      {employeeDocuments.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"
                        >
                          <p className="font-semibold">
                            {item.documentName || item.documentType}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.documentNumber
                              ? `Number: ${item.documentNumber} · `
                              : ""}
                            {item.fileName}
                          </p>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() =>
                                void documentService.download(
                                  item.id,
                                  item.fileName,
                                )
                              }
                            >
                              <Download size={14} /> Download
                            </button>
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => setDocumentToDelete(item)}
                            >
                              <Trash2 size={14} /> Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="space-y-3">
                    {[
                      ...DOCUMENT_ROWS.map((row) => ({
                        ...row,
                        custom: false,
                      })),
                      ...pendingDocuments
                        .filter(
                          (row) =>
                            row.documentName.startsWith("Marksheet: ") ||
                            row.documentName.startsWith("Document: "),
                        )
                        .map((row) => ({
                          code: row.key,
                          name: row.documentName,
                          custom: true,
                        })),
                    ].map((row) => {
                      const type = documentTypes.find(
                        (type) =>
                          type.code === (row.custom ? "OTHER" : row.code) &&
                          type.status === "ACTIVE",
                      );
                      const draft = pendingDocuments.find((doc) =>
                        row.custom
                          ? doc.key === row.code
                          : doc.documentName === row.name,
                      );
                      const updateRow = (
                        field: keyof Omit<PendingDocument, "key">,
                        value: number | string | File | null,
                      ) => {
                        if (draft)
                          updatePendingDocument(draft.key, field, value);
                        else if (type)
                          setPendingDocuments((docs) => [
                            ...docs,
                            {
                              ...emptyDocument(row.name, type.id),
                              [field]: value,
                            },
                          ]);
                      };
                      return (
                        <div
                          key={row.code}
                          className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-700 dark:bg-slate-800/40"
                        >
                          <div className="mb-2 flex items-center justify-between">
                            <strong className="text-sm">{row.name}</strong>
                            {row.custom && (
                              <button
                                type="button"
                                className="icon-button text-rose-600"
                                aria-label="Remove custom document"
                                onClick={() =>
                                  draft && removePendingDocument(draft.key)
                                }
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                          <div className="grid gap-3 md:grid-cols-2">
                            <label>
                              <span className="label">
                                Document / Certificate Number
                              </span>
                              <input
                                className="input"
                                value={draft?.documentNumber ?? ""}
                                onChange={(e) =>
                                  updateRow("documentNumber", e.target.value)
                                }
                                placeholder="Enter document number (optional)"
                                disabled={!type}
                              />
                            </label>
                            <label className="block">
                              <span className="label">
                                Upload file (max 1 MB)
                              </span>
                              <span
                                className={`relative mt-1 flex min-h-[76px] items-center gap-3 rounded-xl border border-dashed px-4 py-3 transition ${type ? "cursor-pointer border-violet-300 bg-violet-50/40 hover:border-violet-500 dark:border-violet-700 dark:bg-violet-950/20" : "cursor-not-allowed border-slate-200 opacity-60 dark:border-slate-700"}`}
                              >
                                <FileUp
                                  size={23}
                                  className="shrink-0 text-violet-600 dark:text-violet-300"
                                  aria-hidden="true"
                                />
                                <span className="min-w-0 text-sm text-slate-700 dark:text-slate-200">
                                  {draft?.file
                                    ? draft.file.name
                                    : "Choose a document to upload"}
                                  <span className="mt-1 block text-xs text-slate-500">
                                    PDF, JPG, PNG, DOC or DOCX
                                  </span>
                                </span>
                                <input
                                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                                  type="file"
                                  aria-label={`Upload ${row.name}`}
                                  accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
                                  disabled={!type}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0] ?? null;
                                    if (
                                      file &&
                                      (!DOCUMENT_EXTENSIONS.test(file.name) ||
                                        file.size > DOCUMENT_MAX_BYTES ||
                                        file.size === 0)
                                    ) {
                                      e.target.value = "";
                                      window.alert(
                                        "Only JPG, PNG, PDF, DOC or DOCX files up to 1 MB are allowed.",
                                      );
                                      return;
                                    }
                                    updateRow("file", file);
                                  }}
                                />
                              </span>
                              {!type && (
                                <span className="block text-xs text-rose-600">
                                  Document type unavailable; contact the
                                  administrator.
                                </span>
                              )}
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-5 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="mb-3 font-semibold">
                      Add Custom Marksheet / Document
                    </p>
                    <div className="grid gap-3 md:grid-cols-3">
                      <label>
                        <span className="label">Category</span>
                        <select
                          className="select"
                          value={customDocumentCategory}
                          onChange={(e) =>
                            setCustomDocumentCategory(e.target.value)
                          }
                        >
                          <option value="MARKSHEET">Custom Marksheet</option>
                          <option value="DOCUMENT">Custom Document</option>
                        </select>
                      </label>
                      <label className="md:col-span-2">
                        <span className="label">Custom name</span>
                        <input
                          className="input"
                          value={customDocumentName}
                          onChange={(e) =>
                            setCustomDocumentName(e.target.value)
                          }
                          placeholder="e.g. Diploma Semester 1, Experience Letter"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary mt-3"
                      disabled={!customDocumentName.trim()}
                      onClick={addCustomDocument}
                    >
                      <Plus size={15} /> Add to list
                    </button>
                  </div>
                </FormSection>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="sticky bottom-0 z-30 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-4 py-3 shadow-md backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div>
          <p className="text-sm font-bold text-slate-800 dark:text-white">
            {payrollContractMode
              ? "Update salary & contract"
              : editing
                ? "Update employee"
                : `Employee registration · Section ${employeeFormTabs.findIndex((tab) => tab.value === activeTab) + 1} of ${employeeFormTabs.length}`}
          </p>

          <p className="text-xs text-slate-500">
            {payrollContractMode
              ? "Only salary and contract changes will be saved."
              : editing
                ? "Save changes to employee details, salary and contract."
                : `${completedDraftTabs.length} of ${employeeFormTabs.length} sections saved. Use Save & Next to continue.`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!editing && !payrollContractMode && (
            <button
              type="button"
              className="btn-secondary"
              disabled={draftBusy || saving}
              onClick={() => {
                void saveEmployeeDraft(false, false, true);
              }}
            >
              <FileText size={16} /> Save Draft & Exit
            </button>
          )}
          <Link
            to={
              payrollContractMode
                ? returnTo
                : editing && id
                  ? `/employees/${id}`
                  : "/employees"
            }
            className="btn-secondary"
          >
            Cancel
          </Link>

          <button
            type={
              !editing &&
              !payrollContractMode &&
              activeTab !== employeeFormTabs[employeeFormTabs.length - 1].value
                ? "button"
                : "submit"
            }
            disabled={saving || (!editing && !payrollContractMode && draftBusy)}
            className="btn-primary"
            onClick={
              !editing &&
              !payrollContractMode &&
              activeTab !== employeeFormTabs[employeeFormTabs.length - 1].value
                ? () => {
                    void saveEmployeeDraft(true, true);
                  }
                : undefined
            }
          >
            <Save size={16} />
            {saving || (!editing && !payrollContractMode && draftBusy)
              ? "Saving…"
              : payrollContractMode
                ? "Save & Close"
                : editing
                  ? "Save employee"
                  : activeTab ===
                      employeeFormTabs[employeeFormTabs.length - 1].value
                    ? "Finish Registration"
                    : "Save & Next"}
          </button>
        </div>
      </div>

      <ActionDialog
        open={archiveDialogOpen}
        title="Archive employee?"
        description="The employee will be removed from active employee lists. Payroll, payslips and other historical records will remain preserved."
        confirmLabel="Archive employee"
        tone="danger"
        busy={saving}
        onCancel={() => setArchiveDialogOpen(false)}
        onConfirm={() => void archiveEmployee()}
      />

      <ActionDialog
        open={Boolean(contractToDelete)}
        title="Delete employee contract?"
        description={
          contractToDelete
            ? `${contractToDelete.contractCode} · ${contractToDelete.contractType}. This removes the contract record.`
            : undefined
        }
        confirmLabel="Delete contract"
        tone="danger"
        busy={contractActionBusy}
        onCancel={() => setContractToDelete(null)}
        onConfirm={() => {
          if (!contractToDelete) return;
          void deleteContract(contractToDelete);
        }}
      />

      <ActionDialog
        open={Boolean(bankToDelete)}
        title="Delete bank account?"
        description={
          bankToDelete
            ? `${bankToDelete.bankName} · ${bankToDelete.maskedAccountNumber}`
            : undefined
        }
        confirmLabel="Delete bank account"
        tone="danger"
        busy={deletingAttachment}
        onCancel={() => setBankToDelete(null)}
        onConfirm={() => void deleteExistingBank()}
      />

      <ActionDialog
        open={Boolean(documentToDelete)}
        title="Delete employee document?"
        description={
          documentToDelete
            ? `${documentToDelete.documentType} · ${documentToDelete.fileName}`
            : undefined
        }
        confirmLabel="Delete document"
        tone="danger"
        busy={deletingAttachment}
        onCancel={() => setDocumentToDelete(null)}
        onConfirm={() => void deleteExistingDocument()}
      />
    </form>
  );
}

/**
 * Existing employee -> edit form.
 */
function mapEmployeeToForm(employee: Employee): EmployeeCreatePayload {
  return {
    employeeCode: employee.employeeCode,

    firstName: employee.firstName,

    middleName: employee.middleName ?? "",

    lastName: employee.lastName,

    officialEmail: employee.officialEmail,

    personalEmail: employee.personalEmail ?? "",

    phone: employee.phone ?? "",

    alternatePhone: employee.alternatePhone ?? "",

    dateOfBirth: employee.dateOfBirth ?? "",

    gender: employee.gender ?? "",

    maritalStatus: employee.maritalStatus ?? "",

    bloodGroup: employee.bloodGroup ?? "",

    nationality: employee.nationality ?? "India",

    role: employee.applicationRole ?? "EMPLOYEE",

    managedDepartmentIds:
      employee.managedDepartments?.map((item) => item.departmentId) ?? [],

    additionalDepartmentIds:
      employee.additionalDepartments?.map((item) => item.departmentId) ?? [],

    employment: {
      departmentId: employee.employment?.departmentId ?? null,

      designationId: employee.employment?.designationId ?? null,

      levelId: employee.employment?.levelId ?? null,

      managerId: employee.employment?.managerId ?? null,

      shiftId: employee.employment?.shiftId ?? null,

      employmentType: employee.employment?.employmentType ?? "FULL_TIME",

      joiningDate: employee.employment?.joiningDate ?? today,

      confirmationDate: employee.employment?.confirmationDate ?? "",

      workLocation: employee.employment?.workLocation ?? "",

      workMode: employee.employment?.workMode ?? "OFFICE",

      probationPeriod: employee.employment?.probationPeriod ?? 6,

      noticePeriod: employee.employment?.noticePeriod ?? 60,
    },

    addresses: employee.addresses.length
      ? employee.addresses
      : createEmptyForm().addresses,

    emergencyContacts: employee.emergencyContacts.length
      ? employee.emergencyContacts
      : createEmptyForm().emergencyContacts,
  };
}

/**
 * Empty confirmation date should become undefined.
 */
function cleanEmployment(employment: EmployeeCreatePayload["employment"]) {
  return {
    ...employment,

    confirmationDate: employment.confirmationDate || undefined,
  };
}

function FormSection({
  number,
  title,
  description,
  icon,
  action,
  className = "",
  tab,
  children,
}: {
  number: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  tab?: EmployeeFormTab;
  children: React.ReactNode;
}) {
  return (
    <section data-employee-tab={tab} className={`card p-6 ${className}`}>
      <div
        className="
          flex
          flex-wrap
          items-center
          justify-between

          gap-4
        "
      >
        <div
          className="
            flex
            items-center

            gap-3
          "
        >
          <div
            className="
              grid
              h-11
              w-11
              place-items-center

              rounded-2xl

              bg-violet-50

              text-violet-600

              dark:bg-violet-500/10
            "
          >
            {icon}
          </div>

          <div>
            <div
              className="
                text-xs
                font-black

                tracking-[0.14em]

                text-violet-500
              "
            >
              SECTION {number}
            </div>

            <h2
              className="
                mt-0.5

                font-bold

                text-slate-900
                dark:text-white
              "
            >
              {title}
            </h2>

            <p
              className="
                text-xs

                text-slate-500
                dark:text-slate-400
              "
            >
              {description}
            </p>
          </div>
        </div>

        {action}
      </div>

      <div
        className="
          mt-6
        "
      >
        {children}
      </div>
    </section>
  );
}

function DepartmentMultiSelect({
  label,
  description,
  departments,
  selectedIds,
  onChange,
}: {
  label: string;
  description: string;
  departments: Department[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
}) {
  const selected = departments.filter((department) =>
    selectedIds.includes(department.id),
  );
  const available = departments.filter(
    (department) => !selectedIds.includes(department.id),
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50">
      <div>
        <p className="text-sm font-black text-slate-900 dark:text-white">
          {label}
        </p>
        <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {selected.length === 0 ? (
          <span className="text-xs text-slate-400">None selected</span>
        ) : (
          selected.map((department) => (
            <span
              key={department.id}
              className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm dark:bg-slate-900 dark:text-slate-200"
            >
              {department.departmentName}
              <button
                type="button"
                className="text-slate-400 hover:text-rose-600"
                aria-label={`Remove ${department.departmentName}`}
                onClick={() =>
                  onChange(selectedIds.filter((id) => id !== department.id))
                }
              >
                ×
              </button>
            </span>
          ))
        )}
      </div>

      <select
        className="select mt-3"
        value=""
        onChange={(event) => {
          const value = Number(event.target.value);
          if (Number.isFinite(value) && value > 0)
            onChange([...selectedIds, value]);
        }}
      >
        <option value="">+ Add department</option>
        {available.map((department) => (
          <option key={department.id} value={department.id}>
            {department.departmentName} ({department.departmentCode})
          </option>
        ))}
      </select>
    </div>
  );
}

function SalaryComponentBox({
  title,
  addLabel,
  emptyText,
  components,
  values,
  setValues,
}: {
  title: string;
  addLabel: string;
  emptyText: string;
  components: SalaryComponent[];
  values: Record<number, string>;
  setValues: React.Dispatch<React.SetStateAction<Record<number, string>>>;
}) {
  const selectedComponents = components.filter((component) =>
    Object.prototype.hasOwnProperty.call(values, component.id),
  );

  const availableComponents = components.filter(
    (component) => !Object.prototype.hasOwnProperty.call(values, component.id),
  );

  const defaultValueFor = (component: SalaryComponent) => {
    const percentageResult =
      component.calculationType === "PERCENTAGE" ||
      (component.calculationType === "CONDITIONAL" &&
        component.defaultPercentage != null);

    if (percentageResult && component.defaultPercentage != null) {
      return String(component.defaultPercentage);
    }

    if (component.fixedAmount != null) {
      return String(component.fixedAmount);
    }

    return "";
  };

  const addComponent = (componentId: number) => {
    const component = components.find((item) => item.id === componentId);

    if (!component) {
      return;
    }

    setValues((current) => ({
      ...current,
      [component.id]: defaultValueFor(component),
    }));
  };

  const removeComponent = (componentId: number) => {
    setValues((current) => {
      const next = { ...current };
      delete next[componentId];
      return next;
    });
  };

  return (
    <div className="rounded-3xl border border-slate-200 p-4 dark:border-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-black text-slate-900 dark:text-white">{title}</p>
          <p className="mt-1 text-xs text-slate-500">
            Add only the components that apply to this employee.
          </p>
        </div>

        {availableComponents.length > 0 && (
          <select
            className="select min-w-52"
            value=""
            onChange={(event) => {
              const componentId = Number(event.target.value);

              if (Number.isFinite(componentId) && componentId > 0) {
                addComponent(componentId);
              }
            }}
          >
            <option value="">{addLabel}</option>

            {availableComponents.map((component) => (
              <option key={component.id} value={component.id}>
                {component.name} ({component.code})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {selectedComponents.length ? (
          selectedComponents.map((component) => {
            const percentageResult =
              component.calculationType === "PERCENTAGE" ||
              (component.calculationType === "CONDITIONAL" &&
                component.defaultPercentage != null);

            const condition =
              component.calculationType === "CONDITIONAL"
                ? `${component.calculationBase} ${component.conditionOperator ?? ""} ${component.conditionFrom ?? ""}${
                    component.conditionOperator === "BETWEEN"
                      ? `–${component.conditionTo ?? ""}`
                      : ""
                  }`
                : null;

            return (
              <div
                key={component.id}
                className="rounded-2xl bg-slate-50 p-3 dark:bg-slate-900"
              >
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {component.name}
                    </p>

                    <p className="mt-1 text-[11px] text-slate-400">
                      {condition ?? component.scheduleType}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="icon-button shrink-0 text-rose-600"
                    title={`Remove ${component.name}`}
                    aria-label={`Remove ${component.name}`}
                    onClick={() => removeComponent(component.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <label className="block">
                  <span className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>{percentageResult ? "Rate" : "Amount"}</span>

                    <span className="text-slate-400">
                      {percentageResult
                        ? `% of ${component.calculationBase}`
                        : salaryCurrencyLabel(component)}
                    </span>
                  </span>

                  <input
                    className="input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={values[component.id] ?? ""}
                    placeholder={defaultValueFor(component) || "0"}
                    onChange={(event) =>
                      setValues((current) => ({
                        ...current,
                        [component.id]: event.target.value,
                      }))
                    }
                  />
                </label>
              </div>
            );
          })
        ) : (
          <div className="sm:col-span-2 rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">
            {components.length === 0
              ? "No active components are configured in the payroll master."
              : emptyText}
          </div>
        )}
      </div>
    </div>
  );
}

function salaryCurrencyLabel(component: SalaryComponent) {
  return component.calculationType === "PER_DAY"
    ? "Amount / day"
    : component.calculationType === "PER_SHIFT"
      ? "Amount / shift"
      : "Amount";
}

function SimpleAmountRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
      <span className="font-medium text-slate-700 dark:text-slate-200">
        {label}
      </span>
      <strong className="text-slate-900 dark:text-white">{value}</strong>
    </div>
  );
}

function SalaryPreview({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 font-black text-slate-900">
        ₹
        {Math.max(0, value).toLocaleString("en-IN", {
          maximumFractionDigits: 2,
        })}
      </p>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  disabled = false,
  placeholder = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  return (
    <label>
      <span className="label">{label}</span>

      <input
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="
          input

          disabled:bg-slate-100
          disabled:text-slate-500

          dark:disabled:bg-slate-800
        "
      />
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label>
      <span className="label">{label}</span>

      <input
        type="number"
        min={0}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="input"
      />
    </label>
  );
}

/**
 * Searchable PT State field. Saves the existing two-letter state code
 * (e.g. KA), not the displayed state name. No backend changes required.
 */
function SearchablePtStateField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIndex, setHighlightIndex] = useState(0);
  const [placement, setPlacement] = useState({
    top: 0,
    left: 0,
    width: 0,
    maxHeight: 340,
  });

  const selected = options.find((option) => option.value === value);
  const filtered = options
    .filter((option) => Boolean(option.value))
    .filter((option) =>
      `${option.label} ${option.value}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );

  // Position the floating list outside the scrollable form and fixed footer.
  const updatePlacement = () => {
    const element = inputRef.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const gap = 6;
    const roomBelow = window.innerHeight - rect.bottom - 12;
    const roomAbove = rect.top - 12;
    const upwards = roomBelow < 280 && roomAbove > roomBelow;
    const available = Math.max(80, (upwards ? roomAbove : roomBelow) - gap);
    const maxHeight = Math.min(340, available);
    const top = upwards
      ? Math.max(8, rect.top - gap - maxHeight)
      : rect.bottom + gap;
    setPlacement({ top, left: rect.left, width: rect.width, maxHeight });
  };

  useEffect(() => {
    if (!opened) return;
    updatePlacement();
    window.addEventListener("resize", updatePlacement);
    // Capture scroll events from any scrollable ancestor.
    window.addEventListener("scroll", updatePlacement, true);
    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [opened]);

  useEffect(() => {
    if (!opened) return;
    listRef.current
      ?.querySelector(`[data-pt-index="${highlightIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [highlightIndex, opened]);

  const choose = (code: string) => {
    onChange(code);
    setQuery("");
    setOpened(false);
    setHighlightIndex(0);
  };

  return (
    <div className="min-w-0">
      <label htmlFor="employee-pt-state" className="label">
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id="employee-pt-state"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={opened}
          aria-controls="employee-pt-state-options"
          name="pt-jurisdiction-lookup"
          type="search"
          autoComplete="new-password"
          data-lpignore="true"
          data-1p-ignore="true"
          spellCheck={false}
          className="input w-full pr-9"
          value={opened ? query : (selected?.label ?? "")}
          placeholder="Search PT state (e.g. Karnataka or KA)"
          onFocus={() => {
            setQuery("");
            setHighlightIndex(0);
            updatePlacement();
            setOpened(true);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlightIndex(0);
            setOpened(true);
          }}
          onBlur={() => {
            setOpened(false);
            setQuery("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpened(false);
              setQuery("");
            } else if (event.key === "ArrowDown") {
              event.preventDefault();
              if (!opened) setOpened(true);
              else
                setHighlightIndex((index) =>
                  Math.min(index + 1, filtered.length - 1),
                );
            } else if (event.key === "ArrowUp" && opened) {
              event.preventDefault();
              setHighlightIndex((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter" && opened && filtered.length) {
              event.preventDefault();
              choose(filtered[Math.max(0, highlightIndex)].value);
            }
          }}
        />
        {value && (
          <button
            type="button"
            aria-label="Clear PT state"
            className="absolute right-2 top-1/2 -translate-y-1/2 px-2 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose("")}
          >
            ×
          </button>
        )}
      </div>
      {opened &&
        createPortal(
          <div
            ref={listRef}
            id="employee-pt-state-options"
            role="listbox"
            style={{
              position: "fixed",
              top: placement.top,
              left: placement.left,
              width: placement.width,
              maxHeight: placement.maxHeight,
              zIndex: 99999,
              overflowY: "auto",
              overscrollBehavior: "contain",
            }}
            className="rounded-xl border border-slate-200 bg-white p-1 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onMouseDown={(event) => event.preventDefault()}
          >
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-sm text-slate-500">
                No matching state or union territory
              </div>
            ) : (
              filtered.map((option, index) => (
                <button
                  key={option.value}
                  data-pt-index={index}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  onClick={() => choose(option.value)}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:text-white dark:hover:bg-slate-800 ${
                    index === highlightIndex
                      ? "bg-slate-100 dark:bg-slate-800"
                      : ""
                  }`}
                >
                  {option.label}{" "}
                  <span className="text-xs text-slate-400">
                    ({option.value})
                  </span>
                </button>
              ))
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{
    value: string;
    label: string;
  }>;
}) {
  return (
    <label>
      <span className="label">{label}</span>

      <select
        className="select"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ObjectSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value?: number | null;
  onChange: (value: number | null) => void;
  options: Array<{
    id: number;
    label: string;
  }>;
}) {
  return (
    <label>
      <span className="label">{label}</span>

      <select
        className="select"
        value={value ?? ""}
        onChange={(event) =>
          onChange(event.target.value ? Number(event.target.value) : null)
        }
      >
        <option value="">Not assigned</option>

        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
