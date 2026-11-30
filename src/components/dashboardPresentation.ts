import type { Widget, Placement } from "../services/personalDashboardService";
export const wideWidgets = new Set(["department-overview","attendance-overview","team-attendance","recent-employees","holiday-calendar","birthdays","my-attendance-history","my-leave-balances","my-leave-history","my-payslip-history","team-members","team-leave-queue"]);
export const shortcutWidgets = new Set(["projects","scoped-directory","department-directory","designation-directory"]);
export const newWorkspaceWidgets = new Set(["my-attendance-history","my-leave-balances","my-leave-history","my-payslip-history","team-members","team-leave-queue"]);
export const mainLaneWidgets = new Set(["my-attendance-history","my-leave-history","team-members","team-attendance","attendance-overview","department-overview","recent-employees"]);
export function preferredWide(id:string) { return mainLaneWidgets.has(id); }
export function recommendedLayout(available: Widget[], role?: string): Placement[] {
  const personal = ["my-attendance","my-leave","my-payslips","my-attendance-history","my-leave-balances","my-leave-history","my-payslip-history","holiday-calendar"];
  const company = ["employees","present","on-leave","new-joiners","attendance-overview","department-overview","recent-employees","birthdays","payroll","pending-leave"];
  const team = ["team-employees","team-attendance","team-members","team-leave-queue"];
  const shortcuts = ["projects","scoped-directory","department-directory","designation-directory"];
  const order = role === "HR" ? [...company,...personal,...team,...shortcuts] : role === "MANAGER" ? [...team,...personal,...company,...shortcuts] : [...personal,...company,...team,...shortcuts];
  const allowed = new Set(available.map(w=>w.id));
  // New widget types remain available even if this catalogue grows.
  const unique = [...new Set([...order,...available.map(w=>w.id)])].filter(id=>allowed.has(id));
  return unique.filter(id=>id!=="holidays"||!allowed.has("holiday-calendar")).map(id=>({id,wide:preferredWide(id)}));
}
