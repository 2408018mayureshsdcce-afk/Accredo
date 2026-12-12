import {
  LayoutDashboard, Users, ShieldCheck, Layers, UserCheck, Calendar,
  FilePlus2, FolderOpen, Route, Undo2, Target, Download,
  ClipboardCheck, ListChecks, UsersRound, History, Bell,
  ClipboardList, Inbox, ShieldCheck as Verify, FileSpreadsheet, Archive, BarChart3, FileOutput
} from 'lucide-react';

// Where each role lands after sign-in.
export const ROLE_HOME = {
  Admin: '/dashboard',
  Faculty: '/faculty/dashboard',
  HOD: '/hod/dashboard',
  'IQAC Sub-Incharge': '/subincharge/dashboard',
  'IQAC Coordinator': '/iqac/dashboard'
};
export const PENDING_PATH = '/workspace-pending';
export const homeFor = (roleName) => ROLE_HOME[roleName] || PENDING_PATH;

// Sidebar configuration per role. `badge` names a counter from /notifications/summary.
export const PORTALS = {
  Admin: {
    label: 'Admin',
    section: 'Administration Modules',
    items: [
      { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { name: 'User Management', path: '/users', icon: Users },
      { name: 'Roles & Permissions', path: '/roles', icon: ShieldCheck },
      { name: 'NAAC Framework Setup', path: '/naac-framework', icon: Layers },
      { name: 'Assign Responsibilities', path: '/assign-responsibilities', icon: UserCheck },
      { name: 'Academic Year Setup', path: '/academic-year', icon: Calendar }
    ]
  },
  Faculty: {
    label: 'Faculty',
    section: 'Faculty Workspace',
    items: [
      { name: 'Dashboard', path: '/faculty/dashboard', icon: LayoutDashboard },
      { name: 'Create New Activity', path: '/faculty/activities/new', icon: FilePlus2 },
      { name: 'My Activities', path: '/faculty/activities', icon: FolderOpen, end: true },
      { name: 'Track Approval Status', path: '/faculty/track', icon: Route },
      { name: 'Returned Activities', path: '/faculty/returned', icon: Undo2, badge: 'returned' },
      { name: 'NAAC Responsibilities', path: '/faculty/responsibilities', icon: Target },
      { name: 'KMI Submissions', path: '/faculty/kmi', icon: ClipboardList, badge: 'kmiCorrections' },
      { name: 'Download Reports', path: '/faculty/reports', icon: Download },
      { name: 'Notifications', path: '/notifications', icon: Bell, badge: 'unread' }
    ]
  },
  HOD: {
    label: 'HOD',
    section: 'Department Workspace',
    items: [
      { name: 'Dashboard', path: '/hod/dashboard', icon: LayoutDashboard },
      { name: 'Review Queue', path: '/hod/reviews', icon: ClipboardCheck, badge: 'pendingReviews' },
      { name: 'Department Activities', path: '/hod/activities', icon: ListChecks },
      { name: 'Faculty Overview', path: '/hod/faculty', icon: UsersRound },
      { name: 'Review History', path: '/hod/history', icon: History },
      { name: 'Notifications', path: '/notifications', icon: Bell, badge: 'unread' }
    ]
  },
  'IQAC Sub-Incharge': {
    label: 'IQAC',
    section: 'IQAC Verification',
    items: [
      { name: 'Dashboard', path: '/subincharge/dashboard', icon: LayoutDashboard },
      { name: 'Activity Verification', path: '/subincharge/activities', icon: ClipboardCheck, badge: 'pendingActivities' },
      { name: 'KMI Submissions', path: '/subincharge/kmis', icon: Inbox, badge: 'pendingKmis' },
      { name: 'Verify & Compile', path: '/subincharge/verify-compile', icon: Verify },
      { name: 'Metric Report Builder', path: '/subincharge/report-builder', icon: FileSpreadsheet },
      { name: 'Returned Reports', path: '/subincharge/returned-reports', icon: Undo2, badge: 'returnedReports' },
      { name: 'My Reports', path: '/subincharge/my-reports', icon: History },
      { name: 'Repository', path: '/subincharge/repository', icon: Archive },
      { name: 'Export & Overview', path: '/subincharge/export', icon: FileOutput },
      { name: 'Notifications', path: '/notifications', icon: Bell, badge: 'unread' }
    ]
  },
  'IQAC Coordinator': {
    label: 'IQAC',
    section: 'IQAC Coordination',
    items: [
      { name: 'Dashboard', path: '/iqac/dashboard', icon: LayoutDashboard },
      { name: 'Activity Review', path: '/iqac/activities', icon: ClipboardCheck, badge: 'pendingActivities' },
      { name: 'Metric Reports', path: '/iqac/metrics', icon: FileSpreadsheet, badge: 'pendingReports' },
      { name: 'Central Repository', path: '/iqac/repository', icon: Archive },
      { name: 'Reports & Export', path: '/iqac/reports', icon: BarChart3 },
      { name: 'Notifications', path: '/notifications', icon: Bell, badge: 'unread' }
    ]
  }
};

// Page title/subtitle for the navbar. First match wins, so specific paths come first.
const PAGE_META = [
  [/^\/dashboard$/, 'Admin Overview Dashboard', 'Institutional quality metrics and accreditation monitoring', 'dashboard'],
  [/^\/users$/, 'User Management', 'Manage institutional accounts, roles, and departmental assignments', 'users'],
  [/^\/roles$/, 'Roles & Permissions', 'Role-Based Access Control matrix and privilege governance', 'roles'],
  [/^\/naac-framework$/, 'NAAC Framework Setup', 'Configure Criteria 1–10, Key Indicators, Metrics, and Weightages', 'naac-framework'],
  [/^\/assign-responsibilities$/, 'Assign Responsibilities', 'Distribute NAAC activity reports and metric parameters to faculty', 'assign-responsibilities'],
  [/^\/academic-year$/, 'Academic Year Setup', 'Configure institutional cycles, active assessment terms, and milestones', 'academic-year'],

  [/^\/faculty\/dashboard$/, 'Faculty Dashboard', 'Your activities, approvals and assigned NAAC metrics at a glance', 'Faculty / Dashboard'],
  [/^\/faculty\/activities\/new$/, 'Create New Activity', 'Record an activity in four sections, attach evidence and submit for approval', 'Faculty / New Activity'],
  [/^\/faculty\/activities\/\d+\/edit$/, 'Edit Activity', 'Update your activity and documents before submitting', 'Faculty / Edit Activity'],
  [/^\/faculty\/activities\/\d+$/, 'Activity Details', 'Full record, supporting documents and approval history', 'Faculty / Activity'],
  [/^\/faculty\/activities$/, 'My Activities', 'Every activity you have created or submitted', 'Faculty / My Activities'],
  [/^\/faculty\/track$/, 'Track Approval Status', 'See where each activity sits in the approval chain', 'Faculty / Track Status'],
  [/^\/faculty\/returned$/, 'Returned Activities', 'Activities sent back for correction. Fix them and resubmit', 'Faculty / Returned'],
  [/^\/faculty\/responsibilities$/, 'NAAC Responsibilities', 'Metrics assigned to you. Upload the data for each one', 'Faculty / Responsibilities'],
  [/^\/faculty\/reports$/, 'Download Reports', 'Submitted reports and their supporting files', 'Faculty / Reports'],

  [/^\/faculty\/kmi\/new$/, 'Submit KMI Data', 'Send metric data and evidence to the IQAC Sub-Incharge for verification', 'Faculty / KMI'],
  [/^\/faculty\/kmi\/\d+$/, 'KMI Submission', 'Details, evidence and verification history', 'Faculty / KMI'],
  [/^\/faculty\/kmi$/, 'KMI Submissions', 'Metric data you sent to the IQAC Sub-Incharge and its verification status', 'Faculty / KMI'],

  [/^\/hod\/dashboard$/, 'HOD Dashboard', 'Department review workload, faculty progress and NAAC coverage', 'HOD / Dashboard'],
  [/^\/hod\/reviews$/, 'Review Queue', 'Activities waiting for your approval', 'HOD / Review Queue'],
  [/^\/hod\/reviews\/\d+$/, 'Review Activity', 'Check completeness, then forward to IQAC or return with remarks', 'HOD / Review'],
  [/^\/hod\/activities$/, 'Department Activities', 'Monitor every submitted activity in your department', 'HOD / Activities'],
  [/^\/hod\/activities\/\d+$/, 'Activity Details', 'Full record, supporting documents and approval history', 'HOD / Activity'],
  [/^\/hod\/faculty$/, 'Faculty Overview', 'Submission progress for each faculty member', 'HOD / Faculty'],
  [/^\/hod\/history$/, 'Review History', 'Decisions you have made', 'HOD / History'],

  [/^\/subincharge\/dashboard$/, 'IQAC Sub-Incharge Dashboard', 'KMI verification, metric compilation and activity checks', 'IQAC Sub-Incharge / Dashboard'],
  [/^\/subincharge\/activities$/, 'Activity Verification', 'Activities forwarded by HODs for IQAC verification', 'IQAC Sub-Incharge / Activities'],
  [/^\/subincharge\/activities\/\d+$/, 'Verify Activity', 'Check the evidence, confirm the NAAC mapping, then forward or return', 'IQAC Sub-Incharge / Activity'],
  [/^\/subincharge\/kmis$/, 'KMI Submissions', 'Metric data received from faculty KMI in-charges', 'IQAC Sub-Incharge / KMI'],
  [/^\/subincharge\/kmis\/\d+$/, 'KMI Submission', 'Review the data and evidence, then verify or request correction', 'IQAC Sub-Incharge / KMI'],
  [/^\/subincharge\/verify-compile$/, 'Verify & Compile', 'Verify every sub-metric of a main metric, then compile its report', 'IQAC Sub-Incharge / Verify'],
  [/^\/subincharge\/report-builder$/, 'Metric Report Builder', 'Write observations and submit the compiled report to the Coordinator', 'IQAC Sub-Incharge / Report Builder'],
  [/^\/subincharge\/returned-reports$/, 'Returned Reports', 'Reports the Coordinator sent back for revision', 'IQAC Sub-Incharge / Returned'],
  [/^\/subincharge\/my-reports$/, 'My Reports', 'Every metric report you have compiled', 'IQAC Sub-Incharge / Reports'],
  [/^\/subincharge\/repository$/, 'Central Repository', 'Approved evidence indexed by NAAC Criterion, Key Indicator and Metric', 'IQAC Sub-Incharge / Repository'],
  [/^\/subincharge\/export$/, 'Export & Overview', 'Evidence coverage across the NAAC framework', 'IQAC Sub-Incharge / Export'],

  [/^\/iqac\/dashboard$/, 'IQAC Coordinator Dashboard', 'Approvals, metric report evaluation and NAAC evidence coverage', 'IQAC Coordinator / Dashboard'],
  [/^\/iqac\/activities$/, 'Activity Review', 'Activities verified by the Sub-Incharge, waiting for your approval', 'IQAC Coordinator / Activities'],
  [/^\/iqac\/activities\/\d+$/, 'Review Activity', 'Confirm the NAAC mapping, then approve for the Principal or return', 'IQAC Coordinator / Activity'],
  [/^\/iqac\/metrics$/, 'Metric Reports', 'Evaluate compiled metric reports and finalize them into the repository', 'IQAC Coordinator / Metrics'],
  [/^\/iqac\/repository$/, 'Central Repository', 'Approved evidence indexed by NAAC Criterion, Key Indicator and Metric', 'IQAC Coordinator / Repository'],
  [/^\/iqac\/reports$/, 'Reports & Export', 'Evidence coverage across the NAAC framework', 'IQAC Coordinator / Reports'],

  [/^\/notifications$/, 'Notifications', 'Approval requests, returns and approvals', 'Notifications']
];

export const resolvePageMeta = (pathname) => {
  const hit = PAGE_META.find(([re]) => re.test(pathname));
  if (hit) return { title: hit[1], subtitle: hit[2], crumb: hit[3] };
  return { title: 'ACCREDO', subtitle: 'Institutional Quality and Evidence Tracking System', crumb: '' };
};
