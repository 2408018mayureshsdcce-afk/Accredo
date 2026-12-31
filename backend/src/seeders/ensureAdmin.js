const { hashPassword } = require('../services/passwordService');
const { User, Role, Department } = require('../models');

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@accredo.edu').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@123';

/**
 * Runs on every server start. Guarantees that a working admin login exists,
 * even when an older database file (e.g. one seeded under the former
 * "ecredo.edu" domain) is present, in which case auto-seeding is skipped.
 *
 *  1. Migrates legacy @ecredo.edu accounts to @accredo.edu.
 *  2. Creates the admin account if it is missing.
 *  3. Makes sure the admin is active and holds the Admin role.
 *  4. Resets the admin password only when RESET_ADMIN_PASSWORD=true
 *     (or when the account is created).
 */
const ensureAdmin = async () => {
  // 1. Legacy domain migration
  const legacy = await User.findAll();
  for (const u of legacy) {
    if (u.email.endsWith('@ecredo.edu')) {
      const migrated = u.email.replace(/@ecredo\.edu$/, '@accredo.edu');
      const clash = await User.findOne({ where: { email: migrated } });
      if (!clash) {
        u.email = migrated;
        await u.save();
        console.log(`[auth] Migrated account ${migrated}`);
      }
    }
  }

  // 2/3. Admin account
  const adminRole = await Role.findOne({ where: { name: 'Admin' } });
  if (!adminRole) return; // database not seeded yet; the seeder will handle it

  let admin = await User.findOne({ where: { email: ADMIN_EMAIL } });
  const hash = async () => hashPassword(ADMIN_PASSWORD);

  if (!admin) {
    const dept = await Department.findOne({ where: { code: 'CSE' } });
    admin = await User.create({
      fullName: 'Dr. Arvind Rao',
      email: ADMIN_EMAIL,
      contactNumber: '+91 98765 43210',
      password: await hash(),
      isActive: true,
      mustChangePassword: false,
      roleId: adminRole.id,
      departmentId: dept ? dept.id : null
    });
    console.log(`[auth] Created admin account ${ADMIN_EMAIL}`);
    return;
  }

  let changed = false;
  if (!admin.isActive) { admin.isActive = true; changed = true; }
  if (admin.roleId !== adminRole.id) { admin.roleId = adminRole.id; changed = true; }
  if (process.env.RESET_ADMIN_PASSWORD === 'true') {
    admin.password = await hash();
    admin.mustChangePassword = false;
    changed = true;
    console.log(`[auth] Admin password reset for ${ADMIN_EMAIL}`);
  }
  if (changed) await admin.save();
};

module.exports = ensureAdmin;
