const sequelize = require('../config/database');
const User = require('./User');
const Department = require('./Department');
const Role = require('./Role');
const Permission = require('./Permission');
const RolePermission = require('./RolePermission');
const NaacCriterion = require('./NaacCriterion');
const NaacKeyIndicator = require('./NaacKeyIndicator');
const NaacMetric = require('./NaacMetric');
const AcademicYear = require('./AcademicYear');
const AcademicDeadline = require('./AcademicDeadline');
const ResponsibilityAssignment = require('./ResponsibilityAssignment');
const ActivityLog = require('./ActivityLog');
const Activity = require('./Activity');
const ActivityDocument = require('./ActivityDocument');
const ActivityReview = require('./ActivityReview');
const Notification = require('./Notification');
const KmiSubmission = require('./KmiSubmission');
const KmiEvidence = require('./KmiEvidence');
const SubInchargeVerification = require('./SubInchargeVerification');
const MetricReport = require('./MetricReport');
const MetricReportItem = require('./MetricReportItem');
const IqacReviewHistory = require('./IqacReviewHistory');
const RepositoryEntry = require('./RepositoryEntry');

// Department <-> User
Department.hasMany(User, { foreignKey: 'departmentId', as: 'users' });
User.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

// Role <-> User
Role.hasMany(User, { foreignKey: 'roleId', as: 'users' });
User.belongsTo(Role, { foreignKey: 'roleId', as: 'role' });

// Role <-> Permission
Role.belongsToMany(Permission, { through: RolePermission, foreignKey: 'roleId', as: 'permissions' });
Permission.belongsToMany(Role, { through: RolePermission, foreignKey: 'permissionId', as: 'roles' });

// NAAC Hierarchy: Criterion -> KeyIndicator -> Metric
NaacCriterion.hasMany(NaacKeyIndicator, { foreignKey: 'criterionId', as: 'keyIndicators', onDelete: 'CASCADE' });
NaacKeyIndicator.belongsTo(NaacCriterion, { foreignKey: 'criterionId', as: 'criterion' });

NaacKeyIndicator.hasMany(NaacMetric, { foreignKey: 'keyIndicatorId', as: 'metrics', onDelete: 'CASCADE' });
NaacMetric.belongsTo(NaacKeyIndicator, { foreignKey: 'keyIndicatorId', as: 'keyIndicator' });

// Academic Year <-> Deadlines
AcademicYear.hasMany(AcademicDeadline, { foreignKey: 'academicYearId', as: 'deadlines', onDelete: 'CASCADE' });
AcademicDeadline.belongsTo(AcademicYear, { foreignKey: 'academicYearId', as: 'academicYear' });

// Responsibility Assignments
AcademicYear.hasMany(ResponsibilityAssignment, { foreignKey: 'academicYearId', as: 'assignments' });
ResponsibilityAssignment.belongsTo(AcademicYear, { foreignKey: 'academicYearId', as: 'academicYear' });

Department.hasMany(ResponsibilityAssignment, { foreignKey: 'departmentId', as: 'assignments' });
ResponsibilityAssignment.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

User.hasMany(ResponsibilityAssignment, { foreignKey: 'facultyId', as: 'assignments' });
ResponsibilityAssignment.belongsTo(User, { foreignKey: 'facultyId', as: 'faculty' });

NaacCriterion.hasMany(ResponsibilityAssignment, { foreignKey: 'criterionId', as: 'assignments' });
ResponsibilityAssignment.belongsTo(NaacCriterion, { foreignKey: 'criterionId', as: 'criterion' });

NaacKeyIndicator.hasMany(ResponsibilityAssignment, { foreignKey: 'keyIndicatorId', as: 'assignments' });
ResponsibilityAssignment.belongsTo(NaacKeyIndicator, { foreignKey: 'keyIndicatorId', as: 'keyIndicator' });

// Sub-metrics, e.g. 3.2.1(a) and 3.2.1(b) under 3.2.1
NaacMetric.hasMany(NaacMetric, { foreignKey: 'parentMetricId', as: 'subMetrics', onDelete: 'CASCADE' });
NaacMetric.belongsTo(NaacMetric, { foreignKey: 'parentMetricId', as: 'parentMetric' });

NaacMetric.hasMany(ResponsibilityAssignment, { foreignKey: 'metricId', as: 'assignments' });
ResponsibilityAssignment.belongsTo(NaacMetric, { foreignKey: 'metricId', as: 'metric' });

// Activity Logs
User.hasMany(ActivityLog, { foreignKey: 'userId', as: 'activities' });
ActivityLog.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// ── Faculty / HOD activity workflow ──
Activity.belongsTo(User, { foreignKey: 'facultyId', as: 'faculty' });
User.hasMany(Activity, { foreignKey: 'facultyId', as: 'activitiesOwned' });

Activity.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
Department.hasMany(Activity, { foreignKey: 'departmentId', as: 'departmentActivities' });

Activity.belongsTo(AcademicYear, { foreignKey: 'academicYearId', as: 'academicYear' });
AcademicYear.hasMany(Activity, { foreignKey: 'academicYearId', as: 'activities' });

Activity.belongsTo(NaacCriterion, { foreignKey: 'criterionId', as: 'criterion' });
Activity.belongsTo(NaacKeyIndicator, { foreignKey: 'keyIndicatorId', as: 'keyIndicator' });
Activity.belongsTo(NaacMetric, { foreignKey: 'metricId', as: 'metric' });
Activity.belongsTo(ResponsibilityAssignment, { foreignKey: 'assignmentId', as: 'assignment' });

Activity.hasMany(ActivityDocument, { foreignKey: 'activityId', as: 'documents', onDelete: 'CASCADE' });
ActivityDocument.belongsTo(Activity, { foreignKey: 'activityId', as: 'activity' });

Activity.hasMany(ActivityReview, { foreignKey: 'activityId', as: 'reviews', onDelete: 'CASCADE' });
ActivityReview.belongsTo(Activity, { foreignKey: 'activityId', as: 'activity' });
ActivityReview.belongsTo(User, { foreignKey: 'actorId', as: 'actor' });

Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Notification.belongsTo(Activity, { foreignKey: 'activityId', as: 'activity' });
User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications' });

// ── KMI → Sub-Incharge → Coordinator flow ──
KmiSubmission.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
Department.hasMany(KmiSubmission, { foreignKey: 'departmentId', as: 'kmiSubmissions' });

KmiSubmission.belongsTo(User, { foreignKey: 'facultyInchargeId', as: 'facultyIncharge' });
User.hasMany(KmiSubmission, { foreignKey: 'facultyInchargeId', as: 'kmiSubmissions' });

KmiSubmission.belongsTo(User, { foreignKey: 'verifiedById', as: 'verifiedBy' });
KmiSubmission.belongsTo(NaacMetric, { foreignKey: 'metricId', as: 'metric' });
NaacMetric.hasMany(KmiSubmission, { foreignKey: 'metricId', as: 'kmiSubmissions' });
KmiSubmission.belongsTo(ResponsibilityAssignment, { foreignKey: 'assignmentId', as: 'assignment' });

KmiSubmission.hasMany(KmiEvidence, { foreignKey: 'kmiSubmissionId', as: 'evidence', onDelete: 'CASCADE' });
KmiEvidence.belongsTo(KmiSubmission, { foreignKey: 'kmiSubmissionId', as: 'kmiSubmission' });

KmiSubmission.hasMany(SubInchargeVerification, { foreignKey: 'kmiSubmissionId', as: 'verifications', onDelete: 'CASCADE' });
SubInchargeVerification.belongsTo(KmiSubmission, { foreignKey: 'kmiSubmissionId', as: 'kmiSubmission' });
SubInchargeVerification.belongsTo(User, { foreignKey: 'verifiedById', as: 'verifier' });

MetricReport.belongsTo(NaacCriterion, { foreignKey: 'criterionId', as: 'criterion' });
NaacCriterion.hasMany(MetricReport, { foreignKey: 'criterionId', as: 'metricReports' });
MetricReport.belongsTo(NaacMetric, { foreignKey: 'metricId', as: 'metric' });
NaacMetric.hasMany(MetricReport, { foreignKey: 'metricId', as: 'metricReports' });
MetricReport.belongsTo(User, { foreignKey: 'subInchargeId', as: 'subIncharge' });
User.hasMany(MetricReport, { foreignKey: 'subInchargeId', as: 'authoredMetricReports' });
MetricReport.belongsTo(User, { foreignKey: 'coordinatorId', as: 'coordinator' });

MetricReport.hasMany(MetricReportItem, { foreignKey: 'metricReportId', as: 'items', onDelete: 'CASCADE' });
MetricReportItem.belongsTo(MetricReport, { foreignKey: 'metricReportId', as: 'metricReport' });
MetricReportItem.belongsTo(KmiSubmission, { foreignKey: 'kmiSubmissionId', as: 'kmiSubmission' });

IqacReviewHistory.belongsTo(User, { foreignKey: 'performedById', as: 'performedBy' });

// ── Central repository ──
RepositoryEntry.belongsTo(NaacCriterion, { foreignKey: 'criterionId', as: 'criterion' });
RepositoryEntry.belongsTo(NaacKeyIndicator, { foreignKey: 'keyIndicatorId', as: 'keyIndicator' });
RepositoryEntry.belongsTo(NaacMetric, { foreignKey: 'metricId', as: 'metric' });
RepositoryEntry.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });
RepositoryEntry.belongsTo(User, { foreignKey: 'storedById', as: 'storedByUser' });

// Notification sender (KMI / metric events)
Notification.belongsTo(User, { foreignKey: 'senderId', as: 'sender' });

module.exports = {
  sequelize,
  User,
  Department,
  Role,
  Permission,
  RolePermission,
  NaacCriterion,
  NaacKeyIndicator,
  NaacMetric,
  AcademicYear,
  AcademicDeadline,
  ResponsibilityAssignment,
  ActivityLog,
  Activity,
  ActivityDocument,
  ActivityReview,
  Notification,
  KmiSubmission,
  KmiEvidence,
  SubInchargeVerification,
  MetricReport,
  MetricReportItem,
  IqacReviewHistory,
  RepositoryEntry
};
