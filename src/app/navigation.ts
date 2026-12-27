import type { LucideIcon } from 'lucide-react'
import {
  ActivityIcon,
  BookOpenIcon,
  Building2Icon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  ChartColumnIcon,
  ClipboardListIcon,
  ClockAlertIcon,
  ContactIcon,
  FileTextIcon,
  HandCoinsIcon,
  IdCardIcon,
  Undo2Icon,
  UsersIcon,
  WalletIcon,
  GaugeIcon,
  GraduationCapIcon,
  InboxIcon,
  LandmarkIcon,
  LayoutDashboardIcon,
  LibraryIcon,
  SchoolIcon,
  ScrollTextIcon,
  ReceiptTextIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
} from 'lucide-react'
import { hasModule, type Module } from '@/lib/modules'
import type { Permission } from '@/lib/permissions'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Shown to users holding ANY of these. */
  permissions: Permission[]
  /** Needs a school (superadmins must have picked one). */
  tenant: boolean
  /** An add-on the school must have, superadmins included. */
  module?: Module
  /** Shown in the phone bottom bar. */
  primary?: boolean
  end?: boolean
}

export interface NavSection {
  label?: string
  items: NavItem[]
}

/** Any exam work at all puts Exams in the menu; each exam tab then checks its own. */
export const EXAM_WORK: Permission[] = ['create_exams', 'update_exams', 'change_exam_status', 'compute_exam_results', 'view_marksheets', 'view_marklists', 'view_report_cards', 'view_exam_analysis']

export const navigation: NavSection[] = [
  {
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboardIcon, permissions: ['view_dashboard'], tenant: true, primary: true, end: true },
      { to: '/exams', label: 'Exams', icon: ClipboardListIcon, permissions: EXAM_WORK, tenant: true, primary: true },
      { to: '/timetable', label: 'Timetable', icon: CalendarRangeIcon, permissions: ['manage_timetables', 'view_timetables'], tenant: true },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/students', label: 'Pupils', icon: UsersIcon, permissions: ['view_students'], tenant: true, primary: true },
      { to: '/staff', label: 'Staff', icon: IdCardIcon, permissions: ['view_staff'], tenant: true },
      { to: '/assignments', label: 'Assignments', icon: ContactIcon, permissions: ['manage_assignments'], tenant: true },
    ],
  },
  {
    label: 'Teaching',
    items: [
      { to: '/materials', label: 'Teaching materials', icon: LibraryIcon, permissions: ['manage_teaching_materials'], tenant: true },
    ],
  },
  {
    label: 'Finance',
    items: [
      { to: '/finance', label: 'Overview', icon: LandmarkIcon, permissions: ['view_finance'], tenant: true, module: 'finance', end: true },
      { to: '/finance/invoices', label: 'Invoices', icon: FileTextIcon, permissions: ['view_finance'], tenant: true, module: 'finance' },
      { to: '/finance/payments', label: 'Payments', icon: HandCoinsIcon, permissions: ['view_finance'], tenant: true, module: 'finance' },
      { to: '/finance/refunds', label: 'Refunds', icon: Undo2Icon, permissions: ['view_finance'], tenant: true, module: 'finance' },
      { to: '/finance/scholarships', label: 'Scholarships', icon: GraduationCapIcon, permissions: ['view_finance'], tenant: true, module: 'finance' },
      { to: '/finance/arrears', label: 'Arrears', icon: ClockAlertIcon, permissions: ['view_finance'], tenant: true, module: 'finance' },
      { to: '/finance/revenue', label: 'Revenue', icon: ChartColumnIcon, permissions: ['view_finance'], tenant: true, module: 'finance' },
      { to: '/finance/statements', label: 'Statements', icon: ScrollTextIcon, permissions: ['view_finance'], tenant: true, module: 'finance' },
      { to: '/finance/structures', label: 'Fee structures', icon: ReceiptTextIcon, permissions: ['view_finance'], tenant: true, module: 'finance' },
      { to: '/finance/approvals', label: 'Approvals', icon: InboxIcon, permissions: ['view_finance'], tenant: true, module: 'finance' },
      { to: '/finance/setup', label: 'Finance set-up', icon: SlidersHorizontalIcon, permissions: ['view_finance'], tenant: true, module: 'finance' },
    ],
  },
  {
    label: 'School set-up',
    items: [
      { to: '/setup/calendar', label: 'Calendar', icon: CalendarDaysIcon, permissions: ['manage_academic_calendar'], tenant: true },
      { to: '/setup/classes', label: 'Classes', icon: SchoolIcon, permissions: ['manage_classes'], tenant: true },
      { to: '/setup/subjects', label: 'Subjects', icon: BookOpenIcon, permissions: ['manage_subjects'], tenant: true },
      { to: '/setup/grading', label: 'Grading', icon: GaugeIcon, permissions: ['manage_grading_scales'], tenant: true },
      { to: '/settings', label: 'Settings', icon: SettingsIcon, permissions: [], tenant: false, primary: true },
    ],
  },
  {
    label: 'Platform',
    items: [
      { to: '/platform/schools', label: 'Schools', icon: Building2Icon, permissions: ['manage_schools'], tenant: false },
      { to: '/platform/billing', label: 'Billing', icon: WalletIcon, permissions: ['manage_subscriptions'], tenant: false },
      { to: '/platform/health', label: 'System health', icon: ActivityIcon, permissions: ['view_system_health'], tenant: false },
    ],
  },
]

export interface NavViewer {
  can: (...permissions: Permission[]) => boolean
  isPlatformAdmin: boolean
  school: { modules?: string[] } | null
}

/** The menu for this person and school. The start page is the first item of it. */
export function visibleNavigation({ can, isPlatformAdmin, school }: NavViewer): NavSection[] {
  const shown = (item: NavItem) =>
    (item.permissions.length === 0 || can(...item.permissions)) &&
    (!item.tenant || !isPlatformAdmin || school !== null || item.to === '/') &&
    (!item.module || hasModule(school, item.module))

  return navigation.map((section) => ({ ...section, items: section.items.filter(shown) })).filter((section) => section.items.length > 0)
}
