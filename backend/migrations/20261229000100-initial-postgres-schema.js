'use strict';

/**
 * Initial PostgreSQL relational schema for ACCREDO.
 * Includes primary keys, foreign keys, UNIQUE/CHECK constraints, and performance indexes.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { DataTypes } = Sequelize;

    // 1. departments
    await queryInterface.createTable('departments', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      code: { type: DataTypes.STRING(50), allowNull: false, unique: true },
      description: { type: DataTypes.TEXT, allowNull: true },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });

    // 2. roles
    await queryInterface.createTable('roles', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
      description: { type: DataTypes.TEXT, allowNull: true },
      isSystem: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });

    // 3. permissions
    await queryInterface.createTable('permissions', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      module: { type: DataTypes.STRING(120), allowNull: false },
      action: { type: DataTypes.STRING(60), allowNull: false },
      description: { type: DataTypes.STRING(255), allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addConstraint('permissions', {
      fields: ['module', 'action'],
      type: 'unique',
      name: 'uq_permissions_module_action'
    });

    // 4. role_permissions
    await queryInterface.createTable('role_permissions', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      roleId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'roles', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      permissionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'permissions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addConstraint('role_permissions', {
      fields: ['roleId', 'permissionId'],
      type: 'unique',
      name: 'uq_role_permissions_pair'
    });
    await queryInterface.addIndex('role_permissions', ['roleId'], { name: 'idx_role_permissions_role' });

    // 5. users
    await queryInterface.createTable('users', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      fullName: { type: DataTypes.STRING(255), allowNull: false },
      email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      contactNumber: { type: DataTypes.STRING(50), allowNull: true },
      password: { type: DataTypes.STRING(512), allowNull: false },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      mustChangePassword: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      departmentId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'departments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      roleId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'roles', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.sequelize.query('CREATE UNIQUE INDEX idx_users_email_lower ON users (LOWER(email));');
    await queryInterface.addIndex('users', ['roleId'], { name: 'idx_users_role_id' });
    await queryInterface.addIndex('users', ['departmentId'], { name: 'idx_users_department_id' });
    await queryInterface.addIndex('users', ['isActive'], { name: 'idx_users_is_active' });

    // 6. academic_years
    await queryInterface.createTable('academic_years', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      yearName: { type: DataTypes.STRING(50), allowNull: false, unique: true },
      startDate: { type: DataTypes.DATEONLY, allowNull: false },
      endDate: { type: DataTypes.DATEONLY, allowNull: false },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.sequelize.query('ALTER TABLE academic_years ADD CONSTRAINT chk_academic_years_dates CHECK ("endDate" >= "startDate");');
    await queryInterface.addIndex('academic_years', ['isActive'], { name: 'idx_academic_years_active' });

    // 7. academic_deadlines
    await queryInterface.createTable('academic_deadlines', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      academicYearId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'academic_years', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      title: { type: DataTypes.STRING(255), allowNull: false },
      dueDate: { type: DataTypes.DATEONLY, allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      status: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'Pending' },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('academic_deadlines', ['academicYearId'], { name: 'idx_academic_deadlines_year' });
    await queryInterface.addIndex('academic_deadlines', ['dueDate'], { name: 'idx_academic_deadlines_due' });

    // 8. naac_criteria
    await queryInterface.createTable('naac_criteria', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      criterionNumber: { type: DataTypes.INTEGER, allowNull: false, unique: true },
      title: { type: DataTypes.STRING(255), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      weightage: { type: DataTypes.DOUBLE, allowNull: true, defaultValue: 0 },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.sequelize.query('ALTER TABLE naac_criteria ADD CONSTRAINT chk_naac_criteria_num CHECK ("criterionNumber" BETWEEN 1 AND 10);');
    await queryInterface.sequelize.query('ALTER TABLE naac_criteria ADD CONSTRAINT chk_naac_criteria_weight CHECK (weightage IS NULL OR weightage >= 0);');

    // 9. naac_key_indicators
    await queryInterface.createTable('naac_key_indicators', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      criterionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'naac_criteria', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      indicatorNumber: { type: DataTypes.STRING(30), allowNull: false },
      title: { type: DataTypes.STRING(255), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      weightage: { type: DataTypes.DOUBLE, allowNull: true, defaultValue: 0 },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('naac_key_indicators', ['criterionId'], { name: 'idx_naac_ki_criterion' });
    await queryInterface.sequelize.query('ALTER TABLE naac_key_indicators ADD CONSTRAINT chk_naac_ki_weight CHECK (weightage IS NULL OR weightage >= 0);');

    // 10. naac_metrics
    await queryInterface.createTable('naac_metrics', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      keyIndicatorId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'naac_key_indicators', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      parentMetricId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'naac_metrics', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      metricNumber: { type: DataTypes.STRING(50), allowNull: false },
      name: { type: DataTypes.STRING(500), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      metricType: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'Qualitative (QlM)' },
      weightage: { type: DataTypes.DOUBLE, allowNull: true, defaultValue: 0 },
      benchmark: { type: DataTypes.STRING(255), allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('naac_metrics', ['keyIndicatorId'], { name: 'idx_naac_metrics_ki' });
    await queryInterface.addIndex('naac_metrics', ['parentMetricId'], { name: 'idx_naac_metrics_parent' });
    await queryInterface.sequelize.query('ALTER TABLE naac_metrics ADD CONSTRAINT chk_naac_metrics_weight CHECK (weightage IS NULL OR weightage >= 0);');

    // 11. responsibility_assignments
    await queryInterface.createTable('responsibility_assignments', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      academicYearId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'academic_years', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      departmentId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'departments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      facultyId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      criterionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'naac_criteria', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      keyIndicatorId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'naac_key_indicators', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      metricId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'naac_metrics', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      responsibilityType: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'Activity Report' },
      activityTitle: { type: DataTypes.STRING(255), allowNull: true },
      instructions: { type: DataTypes.TEXT, allowNull: true },
      assignedDate: { type: DataTypes.DATEONLY, allowNull: false },
      submissionDeadline: { type: DataTypes.DATEONLY, allowNull: false },
      status: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'Assigned' },
      completionRemarks: { type: DataTypes.TEXT, allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('responsibility_assignments', ['facultyId'], { name: 'idx_resp_faculty' });
    await queryInterface.addIndex('responsibility_assignments', ['academicYearId'], { name: 'idx_resp_year' });
    await queryInterface.addIndex('responsibility_assignments', ['departmentId'], { name: 'idx_resp_dept' });
    await queryInterface.addIndex('responsibility_assignments', ['criterionId'], { name: 'idx_resp_criterion' });
    await queryInterface.addIndex('responsibility_assignments', ['status'], { name: 'idx_resp_status' });

    // 12. activities
    await queryInterface.createTable('activities', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      activityCode: { type: DataTypes.STRING(50), allowNull: true, unique: true },
      academicYearId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'academic_years', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      departmentId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'departments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      facultyId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      assignmentId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'responsibility_assignments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      criterionId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'naac_criteria', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      keyIndicatorId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'naac_key_indicators', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      metricId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'naac_metrics', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      title: { type: DataTypes.STRING(255), allowNull: false },
      activityType: { type: DataTypes.STRING(100), allowNull: true },
      mode: { type: DataTypes.STRING(40), allowNull: true },
      venue: { type: DataTypes.STRING(255), allowNull: true },
      startDate: { type: DataTypes.DATEONLY, allowNull: true },
      endDate: { type: DataTypes.DATEONLY, allowNull: true },
      coordinatorName: { type: DataTypes.STRING(255), allowNull: true },
      coordinatorDesignation: { type: DataTypes.STRING(150), allowNull: true },
      coordinatorEmail: { type: DataTypes.STRING(255), allowNull: true },
      coordinatorPhone: { type: DataTypes.STRING(50), allowNull: true },
      coCoordinators: { type: DataTypes.TEXT, allowNull: true },
      resourcePerson: { type: DataTypes.STRING(255), allowNull: true },
      resourcePersonOrg: { type: DataTypes.STRING(255), allowNull: true },
      collaboratingAgency: { type: DataTypes.STRING(255), allowNull: true },
      objectives: { type: DataTypes.TEXT, allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: true },
      outcomes: { type: DataTypes.TEXT, allowNull: true },
      durationHours: { type: DataTypes.DOUBLE, allowNull: true },
      fundingSource: { type: DataTypes.STRING(100), allowNull: true },
      budgetAmount: { type: DataTypes.DOUBLE, allowNull: true },
      programme: { type: DataTypes.STRING(100), allowNull: true },
      classYear: { type: DataTypes.STRING(60), allowNull: true },
      totalParticipants: { type: DataTypes.INTEGER, allowNull: true },
      maleParticipants: { type: DataTypes.INTEGER, allowNull: true },
      femaleParticipants: { type: DataTypes.INTEGER, allowNull: true },
      externalParticipants: { type: DataTypes.INTEGER, allowNull: true },
      studentCoordinators: { type: DataTypes.TEXT, allowNull: true },
      feedbackCollected: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      stage: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'faculty' },
      status: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'Draft' },
      returnedFromStage: { type: DataTypes.STRING(40), allowNull: true },
      returnRemarks: { type: DataTypes.TEXT, allowNull: true },
      submittedAt: { type: DataTypes.DATE, allowNull: true },
      publishedAt: { type: DataTypes.DATE, allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('activities', ['facultyId'], { name: 'idx_activities_faculty' });
    await queryInterface.addIndex('activities', ['departmentId', 'stage'], { name: 'idx_activities_dept_stage' });
    await queryInterface.addIndex('activities', ['academicYearId'], { name: 'idx_activities_year' });
    await queryInterface.addIndex('activities', ['stage', 'status'], { name: 'idx_activities_stage_status' });
    await queryInterface.sequelize.query('ALTER TABLE activities ADD CONSTRAINT chk_activities_participants CHECK ("totalParticipants" IS NULL OR "totalParticipants" >= 0);');

    // 13. activity_documents (Cloudinary signed storage + metadata)
    await queryInterface.createTable('activity_documents', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      activityId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'activities', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      docType: { type: DataTypes.STRING(100), allowNull: false },
      category: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'Activity Document' },
      fileName: { type: DataTypes.STRING(255), allowNull: false },
      mimeType: { type: DataTypes.STRING(150), allowNull: false },
      sizeBytes: { type: DataTypes.INTEGER, allowNull: false },
      secureUrl: { type: DataTypes.TEXT, allowNull: true },
      publicId: { type: DataTypes.STRING(255), allowNull: true },
      resourceType: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'raw' },
      deliveryType: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'authenticated' },
      isConfidential: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      uploadedById: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      uploaderRole: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'Faculty' },
      uploadedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      storagePath: { type: DataTypes.STRING(512), allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('activity_documents', ['activityId'], { name: 'idx_act_docs_activity' });
    await queryInterface.addIndex('activity_documents', ['publicId'], { name: 'idx_act_docs_public_id' });
    await queryInterface.addIndex('activity_documents', ['uploadedById'], { name: 'idx_act_docs_uploader' });
    await queryInterface.addIndex('activity_documents', ['category'], { name: 'idx_act_docs_category' });
    await queryInterface.sequelize.query('ALTER TABLE activity_documents ADD CONSTRAINT chk_act_docs_size CHECK ("sizeBytes" > 0 AND "sizeBytes" <= 10485760);');

    // 14. activity_reviews
    await queryInterface.createTable('activity_reviews', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      activityId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'activities', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      actorId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      actorRole: { type: DataTypes.STRING(80), allowNull: true },
      action: { type: DataTypes.STRING(60), allowNull: false },
      fromStage: { type: DataTypes.STRING(40), allowNull: true },
      toStage: { type: DataTypes.STRING(40), allowNull: true },
      remarks: { type: DataTypes.TEXT, allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('activity_reviews', ['activityId'], { name: 'idx_act_reviews_activity' });
    await queryInterface.addIndex('activity_reviews', ['actorId'], { name: 'idx_act_reviews_actor' });

    // 15. kmi_submissions
    await queryInterface.createTable('kmi_submissions', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      academicYear: { type: DataTypes.STRING(50), allowNull: false },
      departmentId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'departments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      facultyInchargeId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      assignmentId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'responsibility_assignments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      metricId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'naac_metrics', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      subMetricNumber: { type: DataTypes.STRING(50), allowNull: false },
      submissionTitle: { type: DataTypes.STRING(255), allowNull: false },
      quantitativeValue: { type: DataTypes.DOUBLE, allowNull: true },
      qualitativeNarrative: { type: DataTypes.TEXT, allowNull: true },
      evidenceSummary: { type: DataTypes.TEXT, allowNull: true },
      facultyRemarks: { type: DataTypes.TEXT, allowNull: true },
      status: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'KMI Received' },
      verificationRemarks: { type: DataTypes.TEXT, allowNull: true },
      verifiedById: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      verifiedAt: { type: DataTypes.DATE, allowNull: true },
      submittedAt: { type: DataTypes.DATE, allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('kmi_submissions', ['status'], { name: 'idx_kmi_status' });
    await queryInterface.addIndex('kmi_submissions', ['metricId'], { name: 'idx_kmi_metric' });
    await queryInterface.addIndex('kmi_submissions', ['departmentId'], { name: 'idx_kmi_dept' });
    await queryInterface.addIndex('kmi_submissions', ['facultyInchargeId'], { name: 'idx_kmi_faculty' });
    await queryInterface.sequelize.query('ALTER TABLE kmi_submissions ADD CONSTRAINT chk_kmi_quant CHECK ("quantitativeValue" IS NULL OR "quantitativeValue" >= 0);');

    // 16. kmi_evidence (Cloudinary signed storage + authenticated delivery)
    await queryInterface.createTable('kmi_evidence', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      kmiSubmissionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'kmi_submissions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      category: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'KMI Evidence' },
      fileName: { type: DataTypes.STRING(255), allowNull: false },
      mimeType: { type: DataTypes.STRING(150), allowNull: false },
      sizeBytes: { type: DataTypes.INTEGER, allowNull: false },
      secureUrl: { type: DataTypes.TEXT, allowNull: true },
      publicId: { type: DataTypes.STRING(255), allowNull: true },
      resourceType: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'raw' },
      deliveryType: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'authenticated' },
      isConfidential: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      uploadedById: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      uploaderRole: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'Faculty' },
      uploadedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      storagePath: { type: DataTypes.STRING(512), allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('kmi_evidence', ['kmiSubmissionId'], { name: 'idx_kmi_ev_submission' });
    await queryInterface.addIndex('kmi_evidence', ['publicId'], { name: 'idx_kmi_ev_public_id' });
    await queryInterface.addIndex('kmi_evidence', ['uploadedById'], { name: 'idx_kmi_ev_uploader' });
    await queryInterface.sequelize.query('ALTER TABLE kmi_evidence ADD CONSTRAINT chk_kmi_ev_size CHECK ("sizeBytes" > 0 AND "sizeBytes" <= 10485760);');

    // 17. subincharge_verifications
    await queryInterface.createTable('subincharge_verifications', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      kmiSubmissionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'kmi_submissions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      subMetricNumber: { type: DataTypes.STRING(50), allowNull: false },
      status: { type: DataTypes.STRING(60), allowNull: false },
      remarks: { type: DataTypes.TEXT, allowNull: true },
      verifiedById: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      verifiedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('subincharge_verifications', ['kmiSubmissionId'], { name: 'idx_sub_ver_submission' });
    await queryInterface.addIndex('subincharge_verifications', ['status'], { name: 'idx_sub_ver_status' });

    // 18. metric_reports
    await queryInterface.createTable('metric_reports', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      academicYear: { type: DataTypes.STRING(50), allowNull: false },
      criterionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'naac_criteria', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      metricId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'naac_metrics', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      subInchargeId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      coordinatorId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      title: { type: DataTypes.STRING(255), allowNull: false },
      observations: { type: DataTypes.TEXT, allowNull: true },
      summaryData: { type: DataTypes.TEXT, allowNull: true },
      evidenceChecklist: { type: DataTypes.TEXT, allowNull: true },
      completenessChecklist: { type: DataTypes.TEXT, allowNull: true },
      status: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'Compiled' },
      version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      submittedToCoordinatorAt: { type: DataTypes.DATE, allowNull: true },
      evaluatedAt: { type: DataTypes.DATE, allowNull: true },
      coordinatorSuggestions: { type: DataTypes.TEXT, allowNull: true },
      finalizedAt: { type: DataTypes.DATE, allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('metric_reports', ['status'], { name: 'idx_mr_status' });
    await queryInterface.addIndex('metric_reports', ['metricId'], { name: 'idx_mr_metric' });
    await queryInterface.addIndex('metric_reports', ['subInchargeId'], { name: 'idx_mr_subincharge' });

    // 19. metric_report_items
    await queryInterface.createTable('metric_report_items', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      metricReportId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'metric_reports', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      kmiSubmissionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'kmi_submissions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      subMetricNumber: { type: DataTypes.STRING(50), allowNull: false },
      isVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      subMetricScore: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
      notes: { type: DataTypes.TEXT, allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('metric_report_items', ['metricReportId'], { name: 'idx_mri_report' });
    await queryInterface.addIndex('metric_report_items', ['kmiSubmissionId'], { name: 'idx_mri_submission' });

    // 20. iqac_review_history
    await queryInterface.createTable('iqac_review_history', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      entityType: { type: DataTypes.STRING(50), allowNull: false },
      entityId: { type: DataTypes.INTEGER, allowNull: false },
      performedById: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      previousStatus: { type: DataTypes.STRING(60), allowNull: true },
      newStatus: { type: DataTypes.STRING(60), allowNull: false },
      action: { type: DataTypes.STRING(100), allowNull: false },
      remarks: { type: DataTypes.TEXT, allowNull: true },
      timestamp: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('iqac_review_history', ['entityType', 'entityId'], { name: 'idx_iqac_hist_entity' });

    // 21. repository_entries
    await queryInterface.createTable('repository_entries', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      academicYear: { type: DataTypes.STRING(50), allowNull: false },
      criterionId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'naac_criteria', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      keyIndicatorId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'naac_key_indicators', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      metricId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'naac_metrics', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      entryType: { type: DataTypes.STRING(50), allowNull: false },
      title: { type: DataTypes.STRING(255), allowNull: false },
      sourceId: { type: DataTypes.INTEGER, allowNull: false },
      departmentId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'departments', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      storedById: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT'
      },
      storedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      metadata: { type: DataTypes.TEXT, allowNull: true },
      archived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('repository_entries', ['criterionId'], { name: 'idx_repo_criterion' });
    await queryInterface.addIndex('repository_entries', ['keyIndicatorId'], { name: 'idx_repo_ki' });
    await queryInterface.addIndex('repository_entries', ['metricId'], { name: 'idx_repo_metric' });
    await queryInterface.addIndex('repository_entries', ['entryType', 'sourceId'], { name: 'idx_repo_source' });
    await queryInterface.addIndex('repository_entries', ['academicYear'], { name: 'idx_repo_year' });

    // 22. notifications
    await queryInterface.createTable('notifications', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      type: { type: DataTypes.STRING(80), allowNull: false },
      title: { type: DataTypes.STRING(255), allowNull: false },
      message: { type: DataTypes.TEXT, allowNull: true },
      activityId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'activities', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
      },
      senderId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      entityType: { type: DataTypes.STRING(50), allowNull: true },
      entityId: { type: DataTypes.INTEGER, allowNull: true },
      isRead: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('notifications', ['userId', 'isRead'], { name: 'idx_notif_user_read' });

    // 23. activity_logs
    await queryInterface.createTable('activity_logs', {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      action: { type: DataTypes.STRING(120), allowNull: false },
      module: { type: DataTypes.STRING(100), allowNull: true },
      details: { type: DataTypes.TEXT, allowNull: true },
      ipAddress: { type: DataTypes.STRING(64), allowNull: true },
      createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
    });
    await queryInterface.addIndex('activity_logs', ['userId'], { name: 'idx_act_logs_user' });
    await queryInterface.addIndex('activity_logs', ['createdAt'], { name: 'idx_act_logs_created' });
  },

  async down(queryInterface) {
    const tablesInReverseOrder = [
      'activity_logs',
      'notifications',
      'repository_entries',
      'iqac_review_history',
      'metric_report_items',
      'metric_reports',
      'subincharge_verifications',
      'kmi_evidence',
      'kmi_submissions',
      'activity_reviews',
      'activity_documents',
      'activities',
      'responsibility_assignments',
      'naac_metrics',
      'naac_key_indicators',
      'naac_criteria',
      'academic_deadlines',
      'academic_years',
      'users',
      'role_permissions',
      'permissions',
      'roles',
      'departments'
    ];
    for (const table of tablesInReverseOrder) {
      await queryInterface.dropTable(table);
    }
  }
};
