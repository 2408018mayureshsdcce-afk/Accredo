const { Op } = require('sequelize');
const { User, Role, Notification, ResponsibilityAssignment } = require('../models');

const usersWithRole = async (roleName, { departmentId } = {}) => {
  const where = { isActive: true };
  if (departmentId) where.departmentId = departmentId;
  return User.findAll({
    where,
    include: [{ model: Role, as: 'role', where: { name: roleName }, attributes: ['id', 'name'] }],
    attributes: ['id', 'fullName', 'email', 'departmentId']
  });
};

// IQAC Sub-Incharges that hold a responsibility for the activity's criterion get the
// notification; when none is configured yet, every Sub-Incharge is notified so that
// nothing is silently stranded.
const subInchargesForCriterion = async (criterionId, academicYearId) => {
  const all = await usersWithRole('IQAC Sub-Incharge');
  if (!criterionId || all.length === 0) return all;
  const where = { criterionId, facultyId: { [Op.in]: all.map((u) => u.id) } };
  if (academicYearId) where.academicYearId = academicYearId;
  const rows = await ResponsibilityAssignment.findAll({
    where,
    attributes: ['facultyId']
  });
  const ids = new Set(rows.map((r) => r.facultyId));
  const matched = all.filter((u) => ids.has(u.id));
  return matched.length ? matched : all;
};

// Works for activity events (activityId) and for KMI / metric-report events (entityType + entityId).
const notify = async (users, { type, title, message, activityId, senderId, entityType, entityId }) => {
  const unique = [...new Map(users.filter(Boolean).map((u) => [u.id, u])).values()];
  if (unique.length === 0) return [];
  return Notification.bulkCreate(
    unique.map((u) => ({
      userId: u.id,
      type,
      title,
      message,
      activityId: activityId || null,
      senderId: senderId || null,
      entityType: entityType || null,
      entityId: entityId || null
    }))
  );
};

module.exports = { usersWithRole, subInchargesForCriterion, notify };
