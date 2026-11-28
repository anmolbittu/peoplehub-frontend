/** Supported Iiiqbets application roles. */
export type Role = "ADMIN" | "HR" | "MANAGER" | "EMPLOYEE";

export interface UserSummary {
  id: number;
  email: string;
  username: string;
  role: Role;
  employeeId?: number | null;
  employeeCode?: string | null;
  fullName: string;
  profilePhoto?: string | null;
}

/** Server-verified account access. Never infer platform access from HRMS role. */
export interface AccountScope {
  scope: "PLATFORM" | "IIIQBETS" | "COMPANY" | "PENDING_COMPANY";
  platformAdmin: boolean;
  companies: Array<{
    companyId: number;
    slug: string;
    companyName: string;
    status: string;
    role: string;
    legacyHrmsReady: boolean;
  }>;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  accessExpiresInMinutes: number;
  mustChangePassword: boolean;
  user: UserSummary;
}

export interface RefreshResponse {
  accessToken: string;
  tokenType: string;
  accessExpiresInMinutes: number;
}

export interface Address {
  id?: number;
  addressType: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  primary: boolean;
}

export interface EmergencyContact {
  id?: number;
  name: string;
  relationship?: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
}

export interface Employment {
  jobRoleId?: number | null;
  jobRoleName?: string | null;
  id?: number;
  departmentId?: number | null;
  departmentName?: string | null;
  designationId?: number | null;
  designationName?: string | null;
  levelId?: number | null;
  levelCode?: string | null;
  levelName?: string | null;
  managerId?: number | null;
  managerName?: string | null;
  shiftId?: number | null;
  shiftName?: string | null;
  employmentType: string;
  joiningDate: string;
  confirmationDate?: string | null;
  workLocation?: string | null;
  workMode?: string | null;
  probationPeriod?: number | null;
  noticePeriod?: number | null;
  employmentStatus?: string;
}

export interface Employee {
  id: number;
  employeeCode: string;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  fullName: string;
  profilePhoto?: string | null;
  officialEmail: string;
  personalEmail?: string | null;
  phone?: string | null;
  alternatePhone?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  maritalStatus?: string | null;
  bloodGroup?: string | null;
  nationality?: string | null;
  employmentStatus: string;
  archived?: boolean;
  applicationRole?: Role;
  managedDepartments?: ManagedDepartment[];
  additionalDepartments?: AdditionalDepartment[];
  employment?: Employment | null;
  addresses: Address[];
  emergencyContacts: EmergencyContact[];
}

export interface ManagedDepartment {
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  primaryScope: boolean;
}

export interface AdditionalDepartment {
  departmentId: number;
  departmentCode: string;
  departmentName: string;
}

export interface EmployeeCreatePayload {
  employeeCode: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  officialEmail: string;
  personalEmail?: string;
  phone?: string;
  alternatePhone?: string;
  dateOfBirth?: string;
  gender?: string;
  maritalStatus?: string;
  bloodGroup?: string;
  nationality?: string;
  role: Role;
  managedDepartmentIds?: number[];
  additionalDepartmentIds?: number[];
  employment: Employment;
  addresses: Address[];
  emergencyContacts: EmergencyContact[];
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface ManagerOption {
  id: number;
  employeeCode: string;
  fullName: string;
  officialEmail: string;
  departmentId?: number | null;
  departmentName?: string | null;
  designationId?: number | null;
  designationName?: string | null;
  levelId?: number | null;
  levelCode?: string | null;
  levelName?: string | null;
  levelRank?: number | null;
  applicationRole?: Role;
  managedDepartments?: ManagedDepartment[];
}

export interface EmployeeLevel {
  id: number;
  levelCode: string;
  levelName: string;
  rankOrder: number;
  description?: string | null;
  status: string;
}

export interface Department {
  id: number;
  departmentCode: string;
  departmentName: string;
  parentDepartmentId?: number | null;
  parentDepartmentName?: string | null;
  departmentHeadEmployeeId?: number | null;
  departmentHeadEmployeeCode?: string | null;
  departmentHeadName?: string | null;
  description?: string | null;
  status: string;
  employeeCount: number;
}

export interface Designation {
  id: number;
  designationCode: string;
  designationName: string;
  departmentId?: number | null;
  departmentName?: string | null;
  minimumLevelId?: number | null;
  minimumLevelCode?: string | null;
  minimumLevelName?: string | null;
  minimumLevelRank?: number | null;
  maximumLevelId?: number | null;
  maximumLevelCode?: string | null;
  maximumLevelName?: string | null;
  maximumLevelRank?: number | null;
  description?: string | null;
  status: string;
}

export interface Shift {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  status: string;
}

export interface Attendance {
  id?: number | null;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentId?: number | null;
  departmentName?: string | null;
  designationId?: number | null;
  designationName?: string | null;
  managerId?: number | null;
  managerName?: string | null;
  attendanceDate: string;
  checkIn?: string | null;
  checkOut?: string | null;
  workingMinutes?: number | null;
  status: string;
  remarks?: string | null;
  synthetic?: boolean;
  source?: string | null;
}

export interface AttendanceSummary {
  totalRows: number;
  present: number;
  absent: number;
  leave: number;
  halfDay: number;
  workFromHome: number;
  holiday: number;
  weeklyOff: number;
  notMarked: number;
  totalWorkedMinutes: number;
}

export interface AttendanceHistory {
  from: string;
  to: string;
  records: Attendance[];
  summary: AttendanceSummary;
}

export interface BulkAttendanceResult {
  requestedEmployees: number;
  requestedDays: number;
  created: number;
  updated: number;
  skipped: number;
  warnings: string[];
}

export interface LeaveType {
  id: number;
  name: string;
  code: string;
  daysPerYear: number;
  paid: boolean;
  status: string;
  requestCount?: number;
  balanceCount?: number;
  hardDeletable?: boolean;
}

export interface LeaveBalance {
  id: number;
  leaveTypeId: number;
  leaveType: string;
  code: string;
  year: number;
  totalAllocated: number;
  used: number;
  remaining: number;
}

export interface LeaveRequest {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  leaveTypeId: number;
  leaveType: string;
  paidLeave: boolean;
  startDate: string;
  endDate: string;
  totalDays: number;
  lopDays: number;
  lopHours: number;
  reason: string;
  status: string;
  managerApprovedBy?: string | null;
  managerApprovedAt?: string | null;
  hrApprovedBy?: string | null;
  hrApprovedAt?: string | null;
  adminApprovedBy?: string | null;
  adminApprovedAt?: string | null;
  approvalRemarks?: string | null;
}

export interface LeaveLopSummary {
  month: string;
  throughDate: string;
  workingDays: number;
  eligibleDays: number;
  dailyScheduledHours: number;
  scheduledHours: number;
  eligibleScheduledHours: number;
  workedHours: number;
  paidLeaveDays: number;
  paidLeaveHours: number;
  paidDays: number;
  paidHours: number;
  lopDays: number;
  lopHours: number;
  overtimeHours: number;
}

export interface LeaveOverview {
  balances: LeaveBalance[];
  requests: LeaveRequest[];
  lopSummary: LeaveLopSummary;
}

export interface Holiday {
  id: number;
  holidayDate: string;
  name: string;
  description?: string;
  holidayType?: string;
  status: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  actor: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: string;
  ipAddress?: string;
  createdAt: string;
}

export interface DashboardEmployee {
  id: number;
  employeeCode: string;
  fullName: string;
  profilePhoto?: string;
  department?: string;
  designation?: string;
}

export interface DashboardData {
  totalEmployees: number;
  presentToday: number;
  onLeave: number;
  pendingApprovals: number;
  unreadNotifications: number;
  recentEmployees: DashboardEmployee[];
}
// ============================================================================
// Phase 2: Compensation, documents, assets, performance, expenses and loans
// ============================================================================

export interface SalaryComponentScope {
  id?: number;
  scopeType:
    | "EMPLOYEE"
    | "DEPARTMENT"
    | "DESIGNATION"
    | "LOCATION"
    | "EMPLOYMENT_TYPE"
    | string;
  scopeValue: string;
  include: boolean;
  label?: string | null;
}

export interface SalaryComponent {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  componentType: "EARNING" | "DEDUCTION" | "EMPLOYER_CONTRIBUTION";
  taxable: boolean;
  preTax: boolean;
  updateCompensation?: string | null;
  percentageBased: boolean;
  defaultPercentage?: number | null;
  employeeRate?: number | null;
  employerRate?: number | null;
  calculationType:
    | "FIXED"
    | "PERCENTAGE"
    | "CONDITIONAL"
    | "PER_DAY"
    | "PER_SHIFT"
    | "FORMULA"
    | string;
  calculationBase: string;
  fixedAmount?: number | null;
  conditionOperator?: string | null;
  conditionFrom?: number | null;
  conditionTo?: number | null;
  hasMaxLimit: boolean;
  maxAmount?: number | null;
  complexCalculation: boolean;
  formulaExpression?: string | null;
  scheduleType: "RECURRING" | "ONE_TIME" | "VARIABLE" | string;
  oneTimeDate?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;

  // Optional custom allowance/deduction employee eligibility.
  // ALL + EVERY_PAYROLL keeps legacy component behaviour unchanged.
  eligibilityType?:
    | "ALL"
    | "NEW_JOINER"
    | "JOINING_DATE_RANGE"
    | "TENURE"
    | "PROBATION"
    | "CONFIRMED"
    | string;
  eligibilityOperator?: string | null;
  eligibilityValue?: number | null;
  eligibilityValueTo?: number | null;
  eligibilityUnit?: "DAYS" | "MONTHS" | "YEARS" | string | null;
  eligibilityFromDate?: string | null;
  eligibilityToDate?: string | null;
  applyMode?: "EVERY_PAYROLL" | "ONCE" | "FIRST_N_PAYROLLS" | string;
  applyCount?: number | null;

  applyToAllEmployees: boolean;
  prorateByPaidDays: boolean;
  taxTreatment: string;
  includeInPfWages: boolean;
  includeInEsiWages: boolean;
  includeInCtc: boolean;
  payslipVisible: boolean;
  status: string;
  usageCount: number;
  deletable: boolean;
  systemManaged: boolean;
  scopes: SalaryComponentScope[];
}

export interface SalaryItem {
  id?: number;
  componentId: number;
  code?: string;
  name?: string;
  componentType?: string;
  amount: number;
  percentage?: number | null;
  taxTreatment?: string;
  includeInPfWages?: boolean;
  includeInEsiWages?: boolean;
  includeInCtc?: boolean;
}

export interface SalaryStructure {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  currency: string;
  payFrequency: string;
  basicSalary: number;
  grossSalary: number;
  totalDeductions: number;
  employerContributionTotal: number;
  monthlyCtc: number;
  annualCtc: number;
  netSalary: number;
  status: string;
  items: SalaryItem[];
}

export interface BankAccount {
  id: number;
  employeeId: number;
  accountHolderName: string;
  bankName: string;
  maskedAccountNumber: string;
  ifscCode: string;
  branchName?: string | null;
  accountType: string;
  purpose: string;
  verificationStatus: string;
  active: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  primary: boolean;
}

export interface StatutoryProfile {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  pfApplicable: boolean;
  uanMasked?: string | null;
  pfMemberIdMasked?: string | null;
  pfJoiningDate?: string | null;
  pfExitDate?: string | null;
  pfContributionBasis: string;
  higherWagePf: boolean;
  epsApplicable: boolean;
  epsNumberMasked?: string | null;
  epsJoiningDate?: string | null;
  esiApplicable: boolean;
  esiIpNumberMasked?: string | null;
  esiJoiningDate?: string | null;
  esiExitDate?: string | null;
  professionalTaxApplicable: boolean;
  professionalTaxStateCode?: string | null;
  kycStatus: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  active: boolean;
}

export interface StatutoryProfileEdit {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  pfApplicable: boolean;
  uan?: string | null;
  pfMemberId?: string | null;
  pfJoiningDate?: string | null;
  pfExitDate?: string | null;
  pfContributionBasis: string;
  higherWagePf: boolean;
  epsApplicable: boolean;
  epsNumber?: string | null;
  epsJoiningDate?: string | null;
  esiApplicable: boolean;
  esiIpNumber?: string | null;
  esiJoiningDate?: string | null;
  esiExitDate?: string | null;
  professionalTaxApplicable: boolean;
  professionalTaxStateCode?: string | null;
  kycStatus: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  active: boolean;
}

export interface StatutoryRule {
  id: number;
  ruleType: "PF" | "EPS" | "ESI" | "PT" | "CESS" | string;
  countryCode: string;
  stateCode?: string | null;
  name: string;
  employeeRate?: number | null;
  employerRate?: number | null;
  wageCeiling?: number | null;
  calculationBasis?: "BASIC" | "BASIC_PLUS_SELECTED" | "GROSS" | string | null;
  calculationComponentIds?: number[] | null;
  secondaryRate?: number | null;
  secondaryWageCeiling?: number | null;
  thresholdMin?: number | null;
  thresholdMax?: number | null;
  fixedAmount?: number | null;
  ptIncomePeriod?: "MONTHLY" | "HALF_YEARLY" | "ANNUAL" | string | null;
  ptDeductionCycle?: "MONTHLY" | "HALF_YEARLY" | "YEARLY" | string | null;
  ptDeductionMonths?: string | null;
  ptSpecialMonth?: number | null;
  ptSpecialAmount?: number | null;
  ptGender?: "ALL" | "MALE" | "FEMALE" | string | null;
  effectiveFrom: string;
  effectiveTo?: string | null;
  status: string;
  notes?: string | null;
}

export interface StatutoryPreview {
  employeePf: number;
  employerPf: number;
  employerEps: number;
  employeeEsi: number;
  employerEsi: number;
  professionalTax: number;
  totalEmployeeStatutoryDeductions: number;
  totalEmployerContributions: number;
  warnings: string[];
}

export interface PayrollRun {
  id: number;
  payMonth: string;
  status: string;
  processedBy?: string | null;
  processedAt?: string | null;
  notes?: string | null;
  recordCount: number;
  draftCount: number;
  reviewCount: number;
  confirmedCount: number;
  approvedCount: number;
  paidCount: number;
  lockedCount: number;

  // Scoped-payroll progress counters.
  // Optional keeps the frontend backward-compatible with older API responses.
  expectedEmployeeCount?: number;
  remainingEmployeeCount?: number;
  needsRecalculationCount?: number;
}

export type PayrollCalculationScope =
  "ALL" | "DEPARTMENTS" | "EMPLOYEES" | "DEPARTMENTS_AND_EMPLOYEES";

export type PayrollCalculationMode = "REMAINING" | "CHANGED" | "FORCE_SELECTED";

export interface PayrollScopeRequest {
  payMonth: string;
  scope: PayrollCalculationScope;
  departmentIds?: number[];
  employeeIds?: number[];
  excludedEmployeeIds?: number[];
  search?: string;
}

export interface PayrollScopeEmployee {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentId?: number | null;
  departmentName?: string | null;
  designationName?: string | null;
  payrollStatus: string;
  ready: boolean;
  warning: boolean;
  blocked: boolean;
  alreadyCalculated: boolean;
  needsRecalculation: boolean;
  messages: string[];
}

export interface PayrollScopePreview {
  payMonth: string;
  scope: PayrollCalculationScope;
  matchedEmployees: number;
  readyEmployees: number;
  blockedEmployees: number;
  warningEmployees: number;
  alreadyCalculatedEmployees: number;
  remainingEmployees: number;
  needsRecalculationEmployees: number;
  employees: PayrollScopeEmployee[];
  issues: PayrollReadinessIssue[];
}

export interface PayrollCalculationResult {
  run: PayrollRun;
  matchedEmployees: number;
  calculatedEmployees: number;
  recalculatedEmployees: number;
  skippedEmployees: number;
  messages: string[];
}

export interface PayrollItem {
  id: number;
  componentName: string;
  componentType: string;
  amount: number;
}

export interface PayrollStatutoryItem {
  id: number;
  statutoryType: string;
  wageBase: number;
  employeeAmount: number;
  employerAmount: number;
  secondaryEmployerAmount: number;
  stateCode?: string | null;
  identifier?: string | null;
  description?: string | null;
}

export interface SalaryPayment {
  id: number;
  amount: number;
  paymentMode: string;
  paymentStatus: string;
  transactionReference?: string | null;
  paymentDate?: string | null;
  bankName?: string | null;
  maskedAccountNumber?: string | null;
  ifscCode?: string | null;
  failureReason?: string | null;
}

export interface PayrollRecord {
  id: number;
  runId: number;
  payMonth: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  officialEmail?: string | null;
  personalEmail?: string | null;
  departmentName?: string | null;
  designationName?: string | null;
  workLocation?: string | null;
  joiningDate?: string | null;
  bankAccount?: string | null;
  bankName?: string | null;
  bankIfsc?: string | null;
  contractCode?: string | null;
  taxRegime?: string | null;
  pan?: string | null;
  uan?: string | null;
  pfMemberId?: string | null;
  esiIpNumber?: string | null;
  actualBasicSalary: number;
  basicSalary: number;
  payrollDays: number;
  eligibleDays: number;
  paidDays: number;
  lopDays: number;
  dailyScheduledHours: number;
  scheduledHours: number;
  eligibleScheduledHours: number;
  workedHours: number;
  paidLeaveDays: number;
  paidLeaveHours: number;
  paidHours: number;
  lopHours: number;
  overtimeHours: number;
  taxableGross: number;
  reimbursementTotal: number;
  pendingReimbursementAmount: number;
  adjustmentTotal: number;
  loanDeduction: number;
  grossSalary: number;
  totalDeductions: number;
  employerContributionTotal: number;
  monthlyCtc: number;
  netSalary: number;
  ytdGross: number;
  ytdTaxableGross: number;
  ytdEmployeePf: number;
  ytdEmployeeEsi: number;
  ytdProfessionalTax: number;
  ytdTds: number;
  ytdLoanDeduction: number;
  ytdSalaryAdvanceDeduction: number;
  ytdOtherDeductions: number;
  ytdTotalDeductions: number;
  ytdReimbursement: number;
  ytdEncashment: number;
  ytdNetPay: number;
  ytdEmployerPf: number;
  ytdEmployerEsi: number;

  // Recalculation metadata supplied by the scoped payroll backend.
  needsRecalculation?: boolean;
  recalculationReason?: string | null;
  sourceChangedAt?: string | null;
  calculatedAt?: string | null;
  calculationVersion?: number;

  workflowStatus:
    | "DRAFT"
    | "CALCULATED"
    | "REVIEW"
    | "CONFIRMED"
    | "APPROVED"
    | "PAID"
    | "LOCKED"
    | string;
  paymentStatus: string;
  paidOn?: string | null;
  transactionReference?: string | null;
  workEmailStatus?: string | null;
  personalEmailStatus?: string | null;
  payslipEmailedAt?: string | null;
  payslipEmailMessage?: string | null;
  items: PayrollItem[];
  statutoryItems: PayrollStatutoryItem[];
  payment?: SalaryPayment | null;
}

export interface PayrollAdjustment {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  adjustmentType: "LEAVE_ENCASHMENT" | "BONUS_ENCASHMENT" | string;
  allowanceOn: string;
  title: string;
  description?: string | null;
  amount: number;
  status:
    "REQUESTED" | "APPROVED" | "REJECTED" | "IN_PAYROLL" | "PAID" | string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  remarks?: string | null;
  createdAt: string;
}

export interface PayrollReadinessIssue {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  severity: "BLOCKER" | "WARNING" | string;
  code: string;
  message: string;
}

export interface PayrollReadiness {
  payMonth: string;
  activeEmployees: number;
  readyEmployees: number;
  blockedEmployees: number;
  warningEmployees: number;
  issues: PayrollReadinessIssue[];
}

export interface BulkPayrollActionResult {
  requested: number;
  succeeded: number;
  skipped: number;
  messages: string[];
}

export interface PayslipEmailResult {
  payrollRecordId: number;
  employeeCode: string;
  workEmailStatus: string;
  personalEmailStatus: string;
  sentAt?: string | null;
  message?: string | null;
}

export interface PayrollSetting {
  id: number;
  autoGenerate: boolean;
  creationDay: number;
  payrollFrequency: string;
  cutoffDay: number;
  prorationMethod: string;
  weeklyOffPolicy: string;
  includeHolidaysAsPaid: boolean;
  holidayCalendarCode?: string | null;
  lopCalculationMethod: string;
  defaultHoursPerDay: number;
  useShiftHours: boolean;
  salaryPaymentDay: number;
  paidLeaveCountsAsPaidHours: boolean;
  unpaidLeaveCountsAsLop: boolean;
  overtimeTreatment: string;
  lopRoundingMethod: string;
}

export interface PayrollDashboard {
  summary: {
    period: string;
    netPayroll: number;
    grossPay: number;
    ctc: number;
    deductions: number;
    activeLoans: number;
    activeLoanAmount: number;
    pendingReimbursements: number;
    pendingReimbursementAmount: number;
  };
  pipeline: {
    draft: number;
    review: number;
    confirmed: number;
    approved: number;
    paid: number;
    locked: number;
  };
  trend: Array<{
    month: string;
    gross: number;
    deductions: number;
    net: number;
  }>;
  departmentCosts: Array<{
    department: string;
    netPay: number;
  }>;
  topEarners: Array<{
    employeeId: number;
    employeeCode: string;
    employeeName: string;
    netPay: number;
  }>;
  contractsEnding: Array<{
    contractId: number;
    contractCode: string;
    employeeId: number;
    employeeCode: string;
    employeeName: string;
    endDate: string;
    daysRemaining: number;
    status: string;
  }>;
  salaryDistribution: Array<{
    band: string;
    employeeCount: number;
  }>;
  deductionComponents: Array<{
    component: string;
    amount: number;
  }>;
}

export interface EmployeeContract {
  id: number;
  contractCode: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  startDate: string;
  endDate?: string | null;
  contractType: string;
  wageType: "MONTHLY" | "DAILY" | "HOURLY" | string;
  dailyCalculationMethod:
    "WORKING_DAYS" | "CALENDAR_DAYS" | "FIXED_30" | string;
  workingDaysPerMonth?: number | null;
  hoursPerDay?: number | null;
  status: string;
  notes?: string | null;
  salaryStructureId?: number | null;
  salaryEffectiveFrom?: string | null;
  salaryEffectiveTo?: string | null;
  currency?: string | null;
  payFrequency?: string | null;
  basicSalary?: number | null;
  grossSalary?: number | null;
  totalDeductions?: number | null;
  netSalary?: number | null;
  dailyBasicRate?: number | null;
  dailyGrossRate?: number | null;
}

export interface IndianTaxSlab {
  id: number;
  ageCategory: string;
  minIncome: number;
  maxIncome?: number | null;
  fixedTaxAmount?: number | null;
  taxRate: number;
}

export interface TaxSurchargeSlab {
  id: number;
  minIncome: number;
  maxIncome?: number | null;
  surchargeRate: number;
}

export interface IndianTaxRegime {
  id: number;
  code: string;
  name: string;
  defaultRegime: boolean;
  standardDeduction: number;
  rebateIncomeLimit: number;
  maxRebate: number;
  cessRate: number;
  status: string;
  slabs: IndianTaxSlab[];
  surchargeSlabs: TaxSurchargeSlab[];
}

export interface TaxDeductionRule {
  id: number;
  code: string;
  displayName: string;
  regimeCode: string;
  maxAmount?: number | null;
  legalReference?: string | null;
  description?: string | null;
  status: string;
}

export interface TaxConfiguration {
  taxYearId: number;
  taxYear: string;
  startDate: string;
  endDate: string;
  status: string;
  regimes: IndianTaxRegime[];
  deductionRules: TaxDeductionRule[];
}

export interface EmployeeTaxDeclaration {
  id?: number | null;
  deductionRuleId: number;
  deductionCode: string;
  deductionName: string;
  regimeCode: string;
  maxAmount?: number | null;
  declaredAmount: number;
  approvedAmount: number;
  proofReference?: string | null;
  status: string;
}

export interface EmployeeTaxProfile {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  taxYearId: number;
  taxYear: string;
  regimeId: number;
  regimeCode: string;
  regimeName: string;
  pan?: string | null;
  residentialStatus: string;
  ageCategory: string;
  previousEmployerIncome: number;
  previousEmployerTds: number;
  otherIncome: number;
  taxCalculationMode: "AUTO" | "FIXED" | string;
  fixedMonthlyTax?: number | null;
  declarationStatus: string;
  proofStatus: string;
  declarations: EmployeeTaxDeclaration[];
}

export interface TdsCalculation {
  id: number;
  payrollRecordId: number;
  payMonth: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  taxYear: string;
  regimeCode: string;
  regimeName: string;
  projectedAnnualGross: number;
  actualTaxableIncomeYtd: number;
  projectedRemainingSalary: number;
  standardDeduction: number;
  approvedDeductions: number;
  hraExemption: number;
  taxableIncome: number;
  taxBeforeRebate: number;
  rebate: number;
  rebateMarginalRelief: number;
  surcharge: number;
  surchargeMarginalRelief: number;
  cess: number;
  annualTaxLiability: number;
  tdsAlreadyDeducted: number;
  monthlyTds: number;
}

export interface DocumentType {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  required: boolean;
  status: string;
}

export interface EmployeeDocument {
  id: number;
  employeeId: number;
  documentTypeId: number;
  documentType: string;
  documentName: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  documentNumber?: string | null;
  expiryDate?: string | null;
  status: string;
  uploadedAt: string;
}

export interface Asset {
  id: number;
  assetCode: string;
  assetName: string;
  assetType: string;
  serialNumber?: string | null;
  purchaseDate?: string | null;
  purchaseCost?: number | null;
  status: string;
  notes?: string | null;
}

export interface AssetAssignment {
  id: number;
  assetId: number;
  assetCode: string;
  assetName: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  assignedDate: string;
  returnedDate?: string | null;
  conditionOnAssignment?: string | null;
  conditionOnReturn?: string | null;
  remarks?: string | null;
  active: boolean;
}

export interface PerformanceReview {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentId?: number | null;
  departmentName?: string | null;
  designationId?: number | null;
  designationName?: string | null;
  managerId?: number | null;
  managerName?: string | null;
  reviewerId?: number | null;
  reviewerName?: string | null;
  cycleId?: number | null;
  cycleName?: string | null;
  reviewPeriod: string;
  rating?: number | null;
  selfRating?: number | null;
  selfComments?: string | null;
  managerRating?: number | null;
  managerComments?: string | null;
  finalRating?: number | null;
  hrComments?: string | null;
  strengths?: string | null;
  improvements?: string | null;
  goals?: string | null;
  comments?: string | null;
  promotionRecommended?: boolean;
  suggestedDesignation?: string | null;
  incrementPercentage?: number | null;
  trainingNeeds?: string | null;
  finalizedByName?: string | null;
  finalizedAt?: string | null;
  status: string;
  reviewDate: string;
  createdAt: string;
}

export interface Reimbursement {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  expenseType: string;
  amount: number;
  expenseDate: string;
  description?: string | null;
  receiptUrl?: string | null;
  status: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  paidAt?: string | null;
  paymentReference?: string | null;
  remarks?: string | null;
  createdAt: string;
}

export type LoanInterestType = "NONE" | "FLAT" | "REDUCING" | string;
export type LoanFeeType = "NONE" | "FIXED" | "PERCENTAGE" | string;

export interface LoanCustomFee {
  name: string;
  feeType: LoanFeeType;
  rate: number;
  configuredAmount: number;
  calculatedAmount?: number | null;
  recoveryType: "FINANCED" | "UPFRONT" | string;
}

export interface LoanPolicyVersion {
  id: number;
  versionNo: number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  minAmount: number;
  maxAmount: number;
  minInstallments: number;
  maxInstallments: number;
  interestType: LoanInterestType;
  annualInterestRate: number;
  serviceFeeType: LoanFeeType;
  serviceFeeRate: number;
  serviceFeeAmount: number;
  processingFeeType: LoanFeeType;
  processingFeeRate: number;
  processingFeeAmount: number;
  otherFeeType: LoanFeeType;
  otherFeeRate: number;
  otherFeeAmount: number;
  feesFinanced: boolean;
  customFees: LoanCustomFee[];
  interestBase: "PRINCIPAL" | "PRINCIPAL_PLUS_FINANCED_FEES" | string;
  recoveryStartRule: "SAME_MONTH" | "NEXT_MONTH" | "SPECIFIC_MONTH" | string;
  maxEmiSalaryPercent?: number | null;
  minimumServiceMonths: number;
  probationEligible: boolean;
  createdBy?: string | null;
  createdAt: string;
}

export interface LoanPolicy {
  id: number;
  code: string;
  name: string;
  category: "LOAN" | "SALARY_ADVANCE" | "ADVANCE" | string;
  description?: string | null;
  active: boolean;
  currentVersion?: LoanPolicyVersion | null;
  versions: LoanPolicyVersion[];
}

export interface LoanInstallmentPreview {
  installmentNo: number;
  openingBalance: number;
  principalComponent: number;
  interestComponent: number;
  feeComponent: number;
  installmentAmount: number;
}

export interface LoanPreview {
  policyId: number;
  policyVersionId: number;
  policyVersionNo: number;
  policyCode: string;
  loanName: string;
  category: string;
  principalAmount: number;
  totalInstallments: number;
  interestType: string;
  interestRate: number;
  interestBase: string;
  serviceFeeType: string;
  serviceFeeRate: number;
  serviceFeeAmount: number;
  processingFeeType: string;
  processingFeeRate: number;
  processingFeeAmount: number;
  otherFeeType: string;
  otherFeeRate: number;
  otherFeeAmount: number;
  feesFinanced: boolean;
  customFees: LoanCustomFee[];
  totalFeeAmount: number;
  upfrontFeeAmount: number;
  financedAmount: number;
  totalInterestAmount: number;
  totalRepayable: number;
  totalCost: number;
  monthlyEmi: number;
  recoveryStartRule: string;
  schedule: LoanInstallmentPreview[];
}

export interface LoanInstallment {
  id: number;
  installmentNo: number;
  dueMonth: string;
  openingBalance: number;
  principalComponent: number;
  interestComponent: number;
  feeComponent: number;
  installmentAmount: number;
  paidAmount: number;
  status: string;
  paidOn?: string | null;
}

export interface EmployeeLoan {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  policyId?: number | null;
  policyVersionId?: number | null;
  policyVersionNo?: number | null;
  loanType: string;
  loanName: string;
  loanCategory?: string | null;
  principalAmount: number;
  interestType?: string | null;
  interestRate: number;
  interestBase?: string | null;
  serviceFeeType?: string | null;
  serviceFeeRate?: number | null;
  serviceFeeAmount?: number | null;
  processingFeeType?: string | null;
  processingFeeRate?: number | null;
  processingFeeAmount?: number | null;
  otherFeeType?: string | null;
  otherFeeRate?: number | null;
  otherFeeAmount?: number | null;
  feesFinanced?: boolean;
  customFees?: LoanCustomFee[];
  totalInterestAmount?: number | null;
  totalFeeAmount?: number | null;
  upfrontFeeAmount?: number | null;
  financedAmount?: number | null;
  totalRepayable?: number | null;
  totalInstallments: number;
  monthlyDeduction?: number | null;
  remainingAmount?: number | null;
  paidAmount?: number | null;
  status: string;
  requestDate?: string | null;
  issuedDate?: string | null;
  firstRecoveryMonth?: string | null;
  lastRecoveryMonth?: string | null;
  requestedAt: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  remarks?: string | null;
  createdAt: string;
}

// ============================================================================
// Phase 3: Enterprise work management, performance cycles and governance
// ============================================================================

export interface TeamMember {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  departmentId?: number | null;
  departmentName?: string | null;
  designationId?: number | null;
  designationName?: string | null;
  levelId?: number | null;
  levelCode?: string | null;
  levelName?: string | null;
  levelRank?: number | null;
  teamRole: string;
  joinedDate: string;
  leftDate?: string | null;
  active: boolean;
}

export interface MyTeamMember {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  profilePhoto?: string | null;
  officialEmail?: string | null;
  phone?: string | null;
  departmentName?: string | null;
  designationName?: string | null;
  levelCode?: string | null;
  levelName?: string | null;
  teams: string[];
  projects: string[];
}

export interface TeamMemberCandidate {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  officialEmail: string;
  departmentId?: number | null;
  departmentName?: string | null;
  designationId?: number | null;
  designationName?: string | null;
  levelId?: number | null;
  levelCode?: string | null;
  levelName?: string | null;
  levelRank?: number | null;
  reportingManagerId?: number | null;
  reportingManagerName?: string | null;
}

export interface TeamDepartment {
  departmentId: number;
  departmentCode: string;
  departmentName: string;
  primaryDepartment: boolean;
}

export interface Team {
  id: number;
  teamCode: string;
  teamName: string;
  description?: string | null;
  departmentId?: number | null;
  departmentName?: string | null;
  departments: TeamDepartment[];
  managerId?: number | null;
  managerName?: string | null;
  status: string;
  activeProjectCount: number;
  members: TeamMember[];
  createdAt: string;
}

export interface ProjectMember {
  roles?: string[];
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  projectRole: string;
  allocationPercentage: number;
  startDate: string;
  endDate?: string | null;
  active: boolean;
}

export interface ProjectProgress {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  reviewTasks: number;
  blockedTasks: number;
  overdueTasks: number;
  completionPercentage: number;
  estimatedHours: number;
  loggedHours: number;
  remainingHours: number;
  timeProgressPercentage: number;
  behindSchedule: boolean;
}

export interface Project {
  id: number;
  projectCode: string;
  projectName: string;
  description?: string | null;
  clientName?: string | null;
  teamId?: number | null;
  teamCode?: string | null;
  teamName?: string | null;
  managerId?: number | null;
  managerName?: string | null;
  startDate: string;
  endDate?: string | null;
  status: string;
  priority: string;
  budget?: number | null;
  progress: ProjectProgress;
  members: ProjectMember[];
  createdAt: string;
  parentProjectId?: number | null;
  projectType?: string;
}

export interface ProjectTask {
  id: number;
  projectId: number;
  projectCode: string;
  projectName: string;
  assignedToId?: number | null;
  assignedToName?: string | null;
  assignedById?: number | null;
  assignedByName?: string | null;
  title: string;
  description?: string | null;
  priority: string;
  status: string;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  estimatedHours?: number | null;
  loggedHours: number;
  remainingHours: number;
  overdue: boolean;
  createdAt: string;
}

export interface Timesheet {
  id: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  projectId: number;
  projectName: string;
  taskId?: number | null;
  taskTitle?: string | null;
  workDate: string;
  hours: number;
  description?: string | null;
  status: string;
  submittedAt: string;
  approvedByName?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
}

export interface PerformanceCycle {
  id: number;
  name: string;
  cycleType: string;
  startDate: string;
  endDate: string;
  selfReviewDeadline?: string | null;
  managerReviewDeadline?: string | null;
  status: string;
  createdAt: string;
}

export interface PerformanceGoal {
  id: number;
  cycleId: number;
  cycleName: string;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  title: string;
  description?: string | null;
  metric?: string | null;
  targetValue?: string | null;
  currentValue?: string | null;
  weight: number;
  progressPercentage: number;
  status: string;
  dueDate?: string | null;
  createdByName?: string | null;
  createdAt: string;
}

export interface UserSession {
  id: number;
  ipAddress?: string | null;
  userAgent?: string | null;
  deviceLabel?: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revoked: boolean;
  current: boolean;
}

export interface Announcement {
  id: number;
  title: string;
  message: string;
  audienceType: string;
  audienceValue?: string | null;
  priority: string;
  publishFrom: string;
  publishUntil?: string | null;
  status: string;
  publishedBy: string;
  createdAt: string;
}

export interface Policy {
  id: number;
  title: string;
  category: string;
  version: string;
  effectiveDate: string;
  description?: string | null;
  attachmentUrl?: string | null;
  acknowledgementRequired: boolean;
  status: string;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// PeopleHUB Assistant
// -----------------------------------------------------------------------------
export interface AssistantField {
  label: string;
  value: string;
}

export interface AssistantAction {
  label: string;
  url: string;
}

export interface AssistantCard {
  title: string;
  subtitle?: string | null;
  fields: AssistantField[];
  actions: AssistantAction[];
}

export interface AssistantChatResponse {
  message: string;
  intent: string;
  contextEmployeeId?: number | null;
  contextEmployeeName?: string | null;
  cards: AssistantCard[];
  suggestions: string[];
}
