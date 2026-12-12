const {
  sequelize,
  Activity,
  ActivityReview,
  ActivityLog,
  ResponsibilityAssignment,
  User
} = require('../models');
const {
  STAGES,
  STAGE_META,
  ACTIVITY_STATUSES,
  NOTIFICATION_TYPES,
  ROLE_NAMES
} = require('../config/constants');
const { usersWithRole, subInchargesForCriterion, notify } = require('./notificationService');
const repository = require('./repositoryService');

/**
 * Activity approval workflow.
 *
 *   Faculty ──submit──▶ HOD ──forward──▶ IQAC Sub-Incharge ──▶ IQAC Coordinator ──▶ Principal ──approve──▶ Published
 *      ▲                 │                     │                      │                  │
 *      └──── return ─────┘◀──── return ────────┘◀───── return ───────┘◀──── return ─────┘
 *
 * Returns always go exactly one step back (as in the workflow diagram). The same
 * `reviewActivity` function drives the HOD today and the IQAC / Principal screens later,
 * so those modules only need UI + routes.
 */

const NEXT_STAGE = {
  [STAGES.HOD]: STAGES.IQAC_SUB,
  [STAGES.IQAC_SUB]: STAGES.IQAC_COORD,
  [STAGES.IQAC_COORD]: STAGES.PRINCIPAL,
  [STAGES.PRINCIPAL]: STAGES.PUBLISHED
};
const PREVIOUS_STAGE = {
  [STAGES.HOD]: STAGES.FACULTY,
  [STAGES.IQAC_SUB]: STAGES.HOD,
  [STAGES.IQAC_COORD]: STAGES.IQAC_SUB,
  [STAGES.PRINCIPAL]: STAGES.IQAC_COORD
};
const STATUS_FOR_STAGE = {
  [STAGES.HOD]: ACTIVITY_STATUSES.PENDING_HOD,
  [STAGES.IQAC_SUB]: ACTIVITY_STATUSES.PENDING_IQAC_SUB,
  [STAGES.IQAC_COORD]: ACTIVITY_STATUSES.PENDING_IQAC_COORD,
  [STAGES.PRINCIPAL]: ACTIVITY_STATUSES.PENDING_PRINCIPAL,
  [STAGES.PUBLISHED]: ACTIVITY_STATUSES.APPROVED
};

const fail = (status, message) => {
  const e = new Error(message);
  e.status = status;
  return e;
};

const roleNameOf = (user) => user.role?.name || '';

/** Can this user review the activity at its current stage? */
const canReview = (activity, user) => {
  const meta = STAGE_META[activity.stage];
  if (!meta || !meta.role) return false;
  if (roleNameOf(user).toLowerCase() !== meta.role.toLowerCase()) return false;
  // An HOD can only act on their own department.
  if (activity.stage === STAGES.HOD) return activity.departmentId === user.departmentId;
  return true;
};

const writeAudit = (user, action, activity, details, transaction) =>
  ActivityLog.create(
    {
      userId: user.id,
      action,
      module: 'Activity Workflow',
      details: `${details} [${activity.activityCode || `#${activity.id}`}: ${activity.title}]`
    },
    { transaction }
  );

// Keep the admin-side NAAC responsibility in step with the activity that fulfils it.
const syncAssignment = async (activity, newStatus, transaction) => {
  if (!activity.assignmentId) return;
  const assignment = await ResponsibilityAssignment.findByPk(activity.assignmentId, { transaction });
  if (!assignment) return;
  if (newStatus === 'Completed' || assignment.status !== 'Completed') {
    assignment.status = newStatus;
    if (newStatus === 'Completed') {
      assignment.completionRemarks = `Activity ${activity.activityCode || `#${activity.id}`} approved and published.`;
    }
    await assignment.save({ transaction });
  }
};

/** Faculty → HOD. Used for the first submission and for re-submission after a return. */
const submitActivity = async (activity, user) => {
  if (activity.stage !== STAGES.FACULTY) {
    throw fail(409, 'This activity has already been submitted.');
  }
  const wasReturned = activity.status === ACTIVITY_STATUSES.RETURNED;
  const action = wasReturned ? 'Resubmitted' : 'Submitted';

  await sequelize.transaction(async (transaction) => {
    activity.stage = STAGES.HOD;
    activity.status = ACTIVITY_STATUSES.PENDING_HOD;
    activity.submittedAt = new Date();
    activity.returnedFromStage = null;
    await activity.save({ transaction });

    await ActivityReview.create(
      {
        activityId: activity.id,
        actorId: user.id,
        actorRole: roleNameOf(user),
        action,
        fromStage: STAGES.FACULTY,
        toStage: STAGES.HOD
      },
      { transaction }
    );
    await syncAssignment(activity, 'In Progress', transaction);
    await writeAudit(user, `Activity ${action}`, activity, `${user.fullName} ${action.toLowerCase()} an activity for HOD approval.`, transaction);
  });

  const hods = await usersWithRole(ROLE_NAMES.HOD, { departmentId: activity.departmentId });
  await notify(hods, {
    type: NOTIFICATION_TYPES.HOD_PENDING,
    title: wasReturned ? 'Corrected activity resubmitted' : 'New activity awaiting your approval',
    message: `${user.fullName} ${wasReturned ? 'resubmitted' : 'submitted'} "${activity.title}".`,
    activityId: activity.id
  });
  return activity;
};

/** Move forward one stage (HOD → Sub-Incharge → Coordinator → Principal → Published). */
const forwardActivity = async (activity, user, remarks) => {
  if (!canReview(activity, user)) {
    throw fail(403, 'You cannot act on this activity at its current stage.');
  }
  const from = activity.stage;
  const to = NEXT_STAGE[from];
  const published = to === STAGES.PUBLISHED;

  // The IQAC Coordinator's approval files the activity in the Central Repository, which is
  // indexed by NAAC Criterion → Key Indicator → Metric, so the mapping must be complete.
  if (from === STAGES.IQAC_COORD && !repository.isFullyMapped(activity)) {
    throw fail(400, 'Map this activity to a NAAC Criterion, Key Indicator and Metric before approving it.');
  }

  await sequelize.transaction(async (transaction) => {
    activity.stage = to;
    activity.status = STATUS_FOR_STAGE[to];
    activity.submittedAt = new Date();
    activity.returnedFromStage = null;
    activity.returnRemarks = null;
    if (published) activity.publishedAt = new Date();
    await activity.save({ transaction });
    if (from === STAGES.IQAC_COORD) await repository.storeActivity(activity, user, { transaction, remarks });

    await ActivityReview.create(
      {
        activityId: activity.id,
        actorId: user.id,
        actorRole: roleNameOf(user),
        action: published ? 'Approved' : 'Forwarded',
        fromStage: from,
        toStage: to,
        remarks: remarks || null
      },
      { transaction }
    );
    if (published) await syncAssignment(activity, 'Completed', transaction);
    await writeAudit(
      user,
      published ? 'Activity Approved & Published' : 'Activity Forwarded',
      activity,
      published
        ? `${user.fullName} approved and published the activity.`
        : `${user.fullName} (${STAGE_META[from].label}) forwarded the activity to ${STAGE_META[to].label}.`,
      transaction
    );
  });

  // Notifications (after commit: a notification failure must never undo the decision).
  const faculty = await User.findByPk(activity.facultyId, { attributes: ['id', 'fullName'] });
  if (published) {
    const hods = await usersWithRole(ROLE_NAMES.HOD, { departmentId: activity.departmentId });
    const coord = await usersWithRole(ROLE_NAMES.IQAC_COORDINATOR);
    await notify([faculty, ...hods, ...coord], {
      type: NOTIFICATION_TYPES.REPORT_APPROVED,
      title: 'Activity approved and published',
      message: `"${activity.title}" has received final approval and is now locked.`,
      activityId: activity.id
    });
  } else {
    const nextReviewers =
      to === STAGES.IQAC_SUB
        ? await subInchargesForCriterion(activity.criterionId, activity.academicYearId)
        : await usersWithRole(STAGE_META[to].role);
    await notify(nextReviewers, {
      type: NOTIFICATION_TYPES.IQAC_VERIFICATION,
      title: `Activity awaiting ${STAGE_META[to].label} review`,
      message: `"${activity.title}" was forwarded by ${user.fullName}.`,
      activityId: activity.id
    });
    await notify([faculty], {
      type: NOTIFICATION_TYPES.IQAC_VERIFICATION,
      title: `Forwarded to ${STAGE_META[to].label}`,
      message: `"${activity.title}" was approved by ${STAGE_META[from].label} and moved to ${STAGE_META[to].label}.`,
      activityId: activity.id
    });
  }
  return activity;
};

/** Send back one stage with mandatory remarks. */
const returnActivity = async (activity, user, remarks) => {
  if (!canReview(activity, user)) {
    throw fail(403, 'You cannot act on this activity at its current stage.');
  }
  if (!remarks || !remarks.trim()) {
    throw fail(400, 'Remarks are required when sending an activity back.');
  }
  const from = activity.stage;
  const to = PREVIOUS_STAGE[from];
  const toFaculty = to === STAGES.FACULTY;

  await sequelize.transaction(async (transaction) => {
    activity.stage = to;
    activity.status = toFaculty ? ACTIVITY_STATUSES.RETURNED : STATUS_FOR_STAGE[to];
    activity.returnedFromStage = from;
    activity.returnRemarks = remarks.trim();
    activity.submittedAt = new Date();
    await activity.save({ transaction });
    // A returned activity is no longer approved evidence.
    if (from === STAGES.IQAC_COORD || from === STAGES.PRINCIPAL) await repository.removeActivity(activity.id, transaction);

    await ActivityReview.create(
      {
        activityId: activity.id,
        actorId: user.id,
        actorRole: roleNameOf(user),
        action: 'Returned',
        fromStage: from,
        toStage: to,
        remarks: remarks.trim()
      },
      { transaction }
    );
    await writeAudit(
      user,
      'Activity Returned',
      activity,
      `${user.fullName} (${STAGE_META[from].label}) returned the activity to ${STAGE_META[to].label}.`,
      transaction
    );
  });

  const faculty = await User.findByPk(activity.facultyId, { attributes: ['id', 'fullName'] });
  let recipients;
  if (toFaculty) recipients = [faculty];
  else if (to === STAGES.HOD) {
    recipients = await usersWithRole(ROLE_NAMES.HOD, { departmentId: activity.departmentId });
  } else if (to === STAGES.IQAC_SUB) {
    recipients = await subInchargesForCriterion(activity.criterionId, activity.academicYearId);
  } else {
    recipients = await usersWithRole(STAGE_META[to].role);
  }
  await notify(recipients, {
    type: NOTIFICATION_TYPES.REPORT_RETURNED,
    title: `Activity returned by ${STAGE_META[from].label}`,
    message: `"${activity.title}": ${remarks.trim()}`,
    activityId: activity.id
  });
  // Keep the faculty informed when a deeper review stage sends work back to the HOD.
  if (!toFaculty) {
    await notify([faculty], {
      type: NOTIFICATION_TYPES.REPORT_RETURNED,
      title: 'Your activity is being re-checked',
      message: `${STAGE_META[from].label} asked ${STAGE_META[to].label} to re-check "${activity.title}".`,
      activityId: activity.id
    });
  }
  return activity;
};

const reviewActivity = (activity, user, action, remarks) => {
  if (action === 'forward') return forwardActivity(activity, user, remarks);
  if (action === 'return') return returnActivity(activity, user, remarks);
  throw fail(400, 'Unknown review action.');
};

module.exports = {
  canReview,
  submitActivity,
  forwardActivity,
  returnActivity,
  reviewActivity,
  STATUS_FOR_STAGE
};
