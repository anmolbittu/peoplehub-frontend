import { Navigate, Route, Routes } from "react-router-dom";
import { PlatformOnlyRoute } from "./components/PlatformOnlyRoute";
import SuperAdminPage from "./pages/SuperAdminPage";
import CompanyInvitationPage from "./pages/CompanyInvitationPage";
import { NotificationProvider } from "./context/NotificationProvider";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { RoleGuard } from "./components/RoleGuard";
import AssetsPage from "./pages/AssetsPage";
import AllowancesPage from "./pages/AllowancesPage";
import DeductionsPage from "./pages/DeductionsPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import PerformanceCyclesPage from "./pages/PerformanceCyclesPage";
import ProjectsPage from "./pages/ProjectsPage";
import WorkHubPage from "./pages/WorkHubPage";
import ProjectNewPage from "./pages/ProjectNewPage";
import ProjectSetupPage from "./pages/ProjectSetupPage";

import SessionsPage from "./pages/SessionsPage";
import TasksPage from "./pages/TasksPage";
import TeamsPage from "./pages/TeamsPage";
import MyTeamPage from "./pages/MyTeamPage";
import TimesheetsPage from "./pages/TimesheetsPage";
import AttendancePage from "./pages/AttendancePage";
import BankAccountsPage from "./pages/BankAccountsPage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import ContractsPage from "./pages/ContractsPage";
import DashboardPage from "./pages/DashboardPage";
import MyDelegationsPage from "./pages/MyDelegationsPage";
import DepartmentsPage from "./pages/DepartmentsPage";
import OrganizationChartPage from "./pages/OrganizationChartPage";
import DesignationsPage from "./pages/DesignationsPage";
import JobRolesPage from "./pages/JobRolesPage";
import EmployeeFormPage from "./pages/EmployeeFormPage";
import EmployeeProfilePage from "./pages/EmployeeProfilePage";
import AccountProfilePage from "./pages/AccountProfilePage";
import EmployeeSelfEditPage from "./pages/EmployeeSelfEditPage";
import EmployeesPage from "./pages/EmployeesPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import HolidaysPage from "./pages/HolidaysPage";
import LeaveApprovalsPage from "./pages/LeaveApprovalsPage";
import LeavePage from "./pages/LeavePage";
import LeaveTypesPage from "./pages/LeaveTypesPage";
import LoansPage from "./pages/LoansPage";
import ReimbursementsPage from "./pages/ReimbursementsPage";
import EncashmentsPage from "./pages/EncashmentsPage";
import LoginPage from "./pages/LoginPage";
import NotFoundPage from "./pages/NotFoundPage";
import NotificationsPage from "./pages/NotificationsPage";
import PayrollPage from "./pages/PayrollPage";
import ScopedEmployeeDirectoryPage from "./pages/ScopedEmployeeDirectoryPage";
import PayrollDashboardPage from "./pages/PayrollDashboardPage";
import MyPayslipsPage from "./pages/MyPayslipsPage";
import PayrollSettingsPage from "./pages/PayrollSettingsPage";
import PerformancePage from "./pages/PerformancePage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import SalaryPage from "./pages/SalaryPage";
import ShiftsPage from "./pages/ShiftsPage";
import PoliciesPage from "./pages/PoliciesPage";
import TaxFilingPage from "./pages/TaxFilingPage";
import TaxTdsPage from "./pages/TaxTdsPage";
import AdminTestDataPage from "./pages/AdminTestDataPage";
import EmployeeImportPage from "./pages/EmployeeImportPage";
import PermissionsPage from "./pages/PermissionsPage";
import ProjectWorkspaceLayout from "./pages/work/ProjectWorkspaceLayout";
import {
  ProjectOverviewPage,
  ProjectActivityPage,
  ProjectTimePage,
  ProjectGanttPage,
  ProjectCalendarPage,
  ProjectVersionsPage,
  ProjectWikiPage,
  ProjectFilesPage,
} from "./pages/work/ProjectScreens";
import {
  IssueCreatePage,
  IssueDetailPage,
  IssueEditPage,
} from "./pages/work/IssueScreens";
import WorkAdministrationPage from "./pages/work/WorkAdministrationPage";
import InsurancePage from "./pages/insurance/InsurancePage";
import ProjectAdvancedSettingsPage from "./pages/work/ProjectAdvancedSettingsPage";
import ProjectIssuesAdvancedPage from "./pages/work/ProjectIssuesAdvancedPage";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/join/:token" element={<CompanyInvitationPage />} />
      <Route
        path="/super-admin"
        element={
          <ProtectedRoute>
            <PlatformOnlyRoute>
              <SuperAdminPage />
            </PlatformOnlyRoute>
          </ProtectedRoute>
        }
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route
        path="/account"
        element={
          <ProtectedRoute>
            <AccountProfilePage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/change-password"
        element={
          <ProtectedRoute>
            <ChangePasswordPage />
          </ProtectedRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <NotificationProvider>
              <Layout />
            </NotificationProvider>
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="my-delegations" element={<MyDelegationsPage />} />
        <Route path="scoped-directory" element={<ScopedEmployeeDirectoryPage />} />
        <Route
          path="settings/user-permissions"
          element={
            <RoleGuard allowedRoles={["ADMIN"]}>
              <PermissionsPage />
            </RoleGuard>
          }
        />
        <Route
          path="settings/report-permissions"
          element={
            <Navigate to="/settings/user-permissions?tab=reports" replace />
          }
        />

        <Route
          path="profile"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
              <EmployeeProfilePage />
            </RoleGuard>
          }
        />
        <Route
          path="profile/edit"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
              <EmployeeSelfEditPage />
            </RoleGuard>
          }
        />
        <Route
          path="employees"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR", "MANAGER"]}>
              <EmployeesPage />
            </RoleGuard>
          }
        />
        <Route
          path="employees/new"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR"]}>
              <EmployeeFormPage />
            </RoleGuard>
          }
        />
        <Route
          path="employees/:id"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR", "MANAGER"]}>
              <EmployeeProfilePage />
            </RoleGuard>
          }
        />
        <Route
          path="employees/:id/edit"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR"]}>
              <EmployeeFormPage />
            </RoleGuard>
          }
        />
        <Route path="organization-chart" element={<RoleGuard allowedRoles={["ADMIN", "HR", "MANAGER"]}><OrganizationChartPage /></RoleGuard>} />
        <Route
          path="departments"
          element={
            <DepartmentsPage />
          }
        />
        <Route
          path="designations"
          element={
            <DesignationsPage />
          }
        />
        <Route path="job-roles" element={<JobRolesPage />} />
        <Route
          path="shifts"
          element={
            <ShiftsPage />
          }
        />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="leave" element={<LeavePage />} />
        <Route
          path="leave-types"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR"]}>
              <LeaveTypesPage />
            </RoleGuard>
          }
        />
        <Route
          path="leave-approvals"
          element={
            <RoleGuard allowedRoles={["ADMIN", "MANAGER"]}>
              <LeaveApprovalsPage />
            </RoleGuard>
          }
        />
        <Route path="holidays" element={<HolidaysPage />} />

        <Route path="salary" element={<SalaryPage />} />
        <Route
          path="allowances"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR"]}>
              <AllowancesPage />
            </RoleGuard>
          }
        />
        <Route
          path="deductions"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR"]}>
              <DeductionsPage />
            </RoleGuard>
          }
        />
        <Route
          path="tax-tds"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR"]}>
              <TaxTdsPage />
            </RoleGuard>
          }
        />
        <Route path="bank-accounts" element={<BankAccountsPage />} />
        {/* Self-service payroll is always the logged-in employee's records. */}
        <Route path="my-payslips" element={<MyPayslipsPage />} />
        {/* Company payroll remains separate and available to authorized managers only. */}
        <Route path="payroll-dashboard" element={<PayrollDashboardPage />} />
        <Route
          path="payroll"
          element={
            <PayrollPage />
          }
        />
        <Route
          path="contracts"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR"]}>
              <ContractsPage />
            </RoleGuard>
          }
        />
        <Route
          path="tax-filing"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR", "MANAGER", "EMPLOYEE"]}>
              <TaxFilingPage />
            </RoleGuard>
          }
        />
        <Route
          path="payroll-settings"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR"]}>
              <PayrollSettingsPage />
            </RoleGuard>
          }
        />
        <Route path="assets" element={<AssetsPage />} />
        <Route path="insurance" element={<InsurancePage />} />
        <Route path="performance" element={<PerformancePage />} />
        <Route path="loans" element={<LoansPage />} />
        <Route path="reimbursements" element={<ReimbursementsPage />} />
        <Route path="encashments" element={<EncashmentsPage />} />

        <Route
          path="my-team"
          element={
            <RoleGuard allowedRoles={["EMPLOYEE", "MANAGER"]}>
              <MyTeamPage />
            </RoleGuard>
          }
        />
        <Route
          path="teams"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR", "MANAGER"]}>
              <TeamsPage />
            </RoleGuard>
          }
        />
        <Route path="work" element={<WorkHubPage />} />
        <Route path="work/:section" element={<WorkHubPage />} />
        <Route
          path="work/admin"
          element={
            <RoleGuard allowedRoles={["ADMIN"]}>
              <WorkAdministrationPage />
            </RoleGuard>
          }
        />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/new" element={<ProjectNewPage />} />
        {/* Project-scoped pages share the same header and navigation */}
        <Route path="projects/:id" element={<ProjectWorkspaceLayout />}>
          <Route index element={<ProjectOverviewPage />} />
          <Route path="activity" element={<ProjectActivityPage />} />
          <Route path="issues" element={<ProjectIssuesAdvancedPage />} />
          <Route path="issues/new" element={<IssueCreatePage />} />
          <Route path="issues/:issueId" element={<IssueDetailPage />} />
          <Route path="issues/:issueId/edit" element={<IssueEditPage />} />
          <Route path="time" element={<ProjectTimePage />} />
          <Route path="gantt" element={<ProjectGanttPage />} />
          <Route path="calendar" element={<ProjectCalendarPage />} />
          <Route path="versions" element={<ProjectVersionsPage />} />
          <Route path="wiki" element={<ProjectWikiPage />} />
          <Route path="files" element={<ProjectFilesPage />} />
          <Route path="members" element={<ProjectSetupPage />} />
          <Route path="settings" element={<ProjectAdvancedSettingsPage />} />
          {/* Old bookmarked URLs continue to work */}
          <Route
            path="work"
            element={<Navigate to="../issues" replace relative="path" />}
          />
        </Route>
        <Route path="tasks" element={<TasksPage />} />
        <Route path="timesheets" element={<TimesheetsPage />} />
        <Route path="performance-cycles" element={<PerformanceCyclesPage />} />
        <Route path="policies" element={<PoliciesPage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route
          path="sessions"
          element={
            <RoleGuard allowedRoles={["ADMIN"]}>
              <SessionsPage />
            </RoleGuard>
          }
        />
        <Route
          path="admin/test-data"
          element={
            <RoleGuard allowedRoles={["ADMIN"]}>
              <AdminTestDataPage />
            </RoleGuard>
          }
        />
        <Route
          path="system/employee-import"
          element={
            <RoleGuard allowedRoles={["ADMIN", "HR"]}>
              <EmployeeImportPage />
            </RoleGuard>
          }
        />

        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
