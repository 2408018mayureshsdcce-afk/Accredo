// ─────────────────────────────────────────────────────────────
// Institutional roles & workflow constants
// ─────────────────────────────────────────────────────────────
const ROLE_NAMES = {
  ADMIN: 'Admin',
  FACULTY: 'Faculty',
  HOD: 'HOD',
  IQAC_COORDINATOR: 'IQAC Coordinator',
  IQAC_SUB: 'IQAC Sub-Incharge',
  PRINCIPAL: 'Principal'
};

// Activity approval workflow (Faculty → HOD → IQAC Sub-Incharge → IQAC Coordinator → Principal)
const STAGES = {
  FACULTY: 'faculty',
  HOD: 'hod',
  IQAC_SUB: 'iqac_sub',
  IQAC_COORD: 'iqac_coord',
  PRINCIPAL: 'principal',
  PUBLISHED: 'published'
};

const STAGE_ORDER = [
  STAGES.FACULTY,
  STAGES.HOD,
  STAGES.IQAC_SUB,
  STAGES.IQAC_COORD,
  STAGES.PRINCIPAL,
  STAGES.PUBLISHED
];

const STAGE_META = {
  [STAGES.FACULTY]: { label: 'Faculty', role: ROLE_NAMES.FACULTY },
  [STAGES.HOD]: { label: 'HOD', role: ROLE_NAMES.HOD, pendingStatus: 'Pending HOD Approval' },
  [STAGES.IQAC_SUB]: { label: 'IQAC Sub-Incharge', role: ROLE_NAMES.IQAC_SUB, pendingStatus: 'Pending IQAC Sub-Incharge' },
  [STAGES.IQAC_COORD]: { label: 'IQAC Coordinator', role: ROLE_NAMES.IQAC_COORDINATOR, pendingStatus: 'Pending IQAC Coordinator' },
  [STAGES.PRINCIPAL]: { label: 'Principal', role: ROLE_NAMES.PRINCIPAL, pendingStatus: 'Pending Principal Approval' },
  [STAGES.PUBLISHED]: { label: 'Published', role: null }
};

const ACTIVITY_STATUSES = {
  DRAFT: 'Draft',
  PENDING_HOD: 'Pending HOD Approval',
  RETURNED: 'Returned',
  PENDING_IQAC_SUB: 'Pending IQAC Sub-Incharge',
  PENDING_IQAC_COORD: 'Pending IQAC Coordinator',
  PENDING_PRINCIPAL: 'Pending Principal Approval',
  APPROVED: 'Approved'
};

const NOTIFICATION_TYPES = {
  HOD_PENDING: 'HOD approval pending',
  IQAC_VERIFICATION: 'IQAC verification',
  REPORT_APPROVED: 'Report approved',
  REPORT_RETURNED: 'Report returned',
  KMI_SUBMISSION: 'KMI submission',
  KMI_CORRECTION: 'KMI correction requested',
  METRIC_EVALUATION: 'Metric report evaluation'
};

const KMI_STATUSES = {
  RECEIVED: 'KMI Received',
  VERIFYING: 'Verifying',
  VERIFIED: 'Verified',
  NEEDS_CORRECTION: 'Needs Correction',
  COMPILED: 'Compiled'
};

const METRIC_REPORT_STATUSES = {
  DRAFTING: 'Drafting',
  COMPILED: 'Compiled',
  SUBMITTED_TO_COORDINATOR: 'Submitted to Coordinator',
  UNDER_EVALUATION: 'Under Evaluation',
  RETURNED: 'Returned',
  FINALIZED: 'Finalized'
};

// Evidence accepted with a KMI submission (PDF, Images, DOCX, XLSX — max 10 MB each).
const KMI_EVIDENCE = {
  accept: ['pdf', 'image', 'doc', 'sheet'],
  hint: 'PDF, DOCX, XLSX or image (JPG/PNG/WEBP) · max 10 MB',
  max: 10
};

const FALLBACK_ACADEMIC_YEAR = '2026–2027';

const ACTIVITY_TYPES = [
  'Seminar',
  'Workshop',
  'Guest Lecture',
  'Faculty Development Programme',
  'Industrial Visit',
  'Field Visit / Study Tour',
  'Cultural Event',
  'Sports Event',
  'NSS / Extension Activity',
  'Competition / Contest',
  'Conference',
  'Certification / Training Course',
  'Placement / Career Guidance',
  'Other'
];

const ACTIVITY_MODES = ['Offline', 'Online', 'Hybrid'];
const FUNDING_SOURCES = ['Self-financed', 'Management', 'Sponsored', 'Government Grant', 'No funding required'];

const PROGRAMMES = ['BCom', 'BCA', 'BVoc', 'MCom', 'BBA', 'BBA (IB)'];
const CLASS_YEARS = ['First Year', 'Second Year', 'Third Year', 'All Years'];

// Supporting documents; confidential categories use Cloudinary authenticated delivery.
const DOCUMENT_TYPES = [
  { key: 'Activity Report', required: true, multiple: false, confidential: true, accept: ['pdf', 'doc'], hint: 'PDF or DOCX (max 10 MB)' },
  { key: 'Brochure / Flyer', required: false, multiple: false, confidential: false, accept: ['pdf', 'image'], hint: 'PDF or image (max 10 MB)' },
  { key: 'Attendance Sheet', required: true, multiple: false, confidential: true, accept: ['pdf', 'image', 'sheet'], hint: 'Signed scan — PDF, XLSX or image (max 10 MB)' },
  { key: 'Photographs', required: true, multiple: true, max: 10, confidential: false, accept: ['image'], hint: 'JPG, PNG or WEBP (max 10 MB)' },
  { key: 'Certificates', required: false, multiple: true, max: 10, confidential: true, accept: ['pdf', 'image'], hint: 'PDF or image (max 10 MB)' },
  { key: 'Feedback Report', required: false, multiple: false, confidential: true, accept: ['pdf', 'doc', 'sheet', 'image'], hint: 'PDF, DOCX, XLSX or image (max 10 MB)' }
];

// Allowed upload MIME types: PDF, images (JPG/PNG/WEBP), DOCX, XLSX.
const MIME_GROUPS = {
  pdf: ['application/pdf'],
  image: ['image/jpeg', 'image/png', 'image/webp'],
  doc: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ],
  sheet: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
};

const ALL_ALLOWED_MIMES = Object.values(MIME_GROUPS).flat();

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB per file

module.exports = {
  PREDEFINED_ROLES: [
    'Admin',
    'Faculty',
    'HOD',
    'IQAC Coordinator',
    'IQAC Sub-Incharge',
    'Principal'
  ],
  PERMISSIONS: [
    'View',
    'Create',
    'Edit',
    'Delete',
    'Approve',
    'Manage'
  ],
  SYSTEM_MODULES: [
    'User Management',
    'Department Management',
    'Roles & Permissions',
    'NAAC Framework',
    'Assign Responsibilities',
    'Academic Year Setup'
  ],
  RESPONSIBILITY_STATUSES: [
    'Assigned',
    'In Progress',
    'Completed',
    'Overdue'
  ],
  RESPONSIBILITY_TYPES: [
    'Activity Report',
    'Key Metric Indicator'
  ],
  ROLE_NAMES,
  STAGES,
  STAGE_ORDER,
  STAGE_META,
  ACTIVITY_STATUSES,
  NOTIFICATION_TYPES,
  KMI_STATUSES,
  METRIC_REPORT_STATUSES,
  KMI_EVIDENCE,
  FALLBACK_ACADEMIC_YEAR,
  ACTIVITY_TYPES,
  ACTIVITY_MODES,
  FUNDING_SOURCES,
  PROGRAMMES,
  CLASS_YEARS,
  DOCUMENT_TYPES,
  MIME_GROUPS,
  ALL_ALLOWED_MIMES,
  MAX_UPLOAD_BYTES
};
