const { hashPassword } = require('../services/passwordService');
const {
  User,
  Role,
  Permission,
  RolePermission,
  Department,
  NaacCriterion,
  NaacKeyIndicator,
  NaacMetric,
  AcademicYear,
  AcademicDeadline,
  ResponsibilityAssignment,
  ActivityLog,
  sequelize
} = require('../models');
const { SYSTEM_MODULES, PERMISSIONS } = require('../config/constants');

const seedDatabase = async (force = false) => {
  try {
    if (process.env.SKIP_STARTUP_SYNC !== 'true') {
      await sequelize.sync();
    }
    const userCount = await User.count();
    if (userCount > 0 && !force) {
      console.log('Database already populated. Skipping automatic seeding.');
      return;
    }

    console.log('Seeding ACCREDO database with institutional framework data...');

    // 1. Seed Roles
    const rolesData = [
      { name: 'Admin', description: 'Master administrator with full system privileges and configuration rights', isSystem: true },
      { name: 'Faculty', description: 'Faculty member responsible for activity reports and metric evidence' },
      { name: 'HOD', description: 'Head of Department overseeing departmental quality assurance and reviews' },
      { name: 'IQAC Coordinator', description: 'Institutional Quality Assurance Cell Coordinator leading accreditation' },
      { name: 'IQAC Sub-Incharge', description: 'IQAC Sub-Incharge assisting with specific criteria and documentation' }
    ];

    const rolesMap = {};
    for (const r of rolesData) {
      const [role] = await Role.findOrCreate({ where: { name: r.name }, defaults: r });
      rolesMap[r.name] = role;
    }

    // 2. Seed Permissions
    const allPermissions = [];
    for (const mod of SYSTEM_MODULES) {
      for (const act of PERMISSIONS) {
        const [perm] = await Permission.findOrCreate({
          where: { module: mod, action: act },
          defaults: {
            module: mod,
            action: act,
            description: `Allows user to ${act.toLowerCase()} within ${mod}`
          }
        });
        allPermissions.push(perm);
      }
    }

    // 3. Map Permissions to Roles
    // Admin gets all
    for (const p of allPermissions) {
      await RolePermission.findOrCreate({
        where: { roleId: rolesMap['Admin'].id, permissionId: p.id }
      });
    }

    // IQAC Coordinator gets View/Create/Edit/Approve/Manage across NAAC, Responsibilities, Academic Years, and View on others
    for (const p of allPermissions) {
      if (['NAAC Framework', 'Assign Responsibilities', 'Academic Year Setup'].includes(p.module)) {
        await RolePermission.findOrCreate({
          where: { roleId: rolesMap['IQAC Coordinator'].id, permissionId: p.id }
        });
      } else if (p.action === 'View') {
        await RolePermission.findOrCreate({
          where: { roleId: rolesMap['IQAC Coordinator'].id, permissionId: p.id }
        });
      }
    }

    // IQAC Sub-Incharge gets View, Edit, Approve on NAAC & Responsibilities
    for (const p of allPermissions) {
      if (['NAAC Framework', 'Assign Responsibilities'].includes(p.module) && ['View', 'Edit', 'Approve'].includes(p.action)) {
        await RolePermission.findOrCreate({
          where: { roleId: rolesMap['IQAC Sub-Incharge'].id, permissionId: p.id }
        });
      } else if (p.action === 'View') {
        await RolePermission.findOrCreate({
          where: { roleId: rolesMap['IQAC Sub-Incharge'].id, permissionId: p.id }
        });
      }
    }

    // HOD gets View/Create/Edit on Responsibilities, View on others
    for (const p of allPermissions) {
      if (p.module === 'Assign Responsibilities' && ['View', 'Create', 'Edit'].includes(p.action)) {
        await RolePermission.findOrCreate({
          where: { roleId: rolesMap['HOD'].id, permissionId: p.id }
        });
      } else if (p.action === 'View') {
        await RolePermission.findOrCreate({
          where: { roleId: rolesMap['HOD'].id, permissionId: p.id }
        });
      }
    }

    // Faculty gets View & Edit on Responsibilities, View on NAAC
    for (const p of allPermissions) {
      if (p.module === 'Assign Responsibilities' && ['View', 'Edit'].includes(p.action)) {
        await RolePermission.findOrCreate({
          where: { roleId: rolesMap['Faculty'].id, permissionId: p.id }
        });
      } else if (p.module === 'NAAC Framework' && p.action === 'View') {
        await RolePermission.findOrCreate({
          where: { roleId: rolesMap['Faculty'].id, permissionId: p.id }
        });
      }
    }

    // 4. Seed Departments
    const deptList = [
      { name: 'Computer Science & Engineering', code: 'CSE', description: 'Department of Computer Science & Engineering' },
      { name: 'Information Technology', code: 'IT', description: 'Department of Information Technology' },
      { name: 'Electronics & Communication', code: 'ECE', description: 'Department of Electronics & Communication' },
      { name: 'Mechanical Engineering', code: 'ME', description: 'Department of Mechanical Engineering' },
      { name: 'Basic Sciences & Humanities', code: 'BSH', description: 'Department of Applied Sciences & Humanities' }
    ];

    const deptsMap = {};
    for (const d of deptList) {
      const [dept] = await Department.findOrCreate({ where: { code: d.code }, defaults: d });
      deptsMap[d.code] = dept;
    }

    // 5. Seed Users
    const adminPasswordHash = await hashPassword('Admin@123');
    const facultyPasswordHash = await hashPassword('Faculty@123');

    const [adminUser] = await User.findOrCreate({
      where: { email: 'admin@accredo.edu' },
      defaults: {
        fullName: 'Dr. Arvind Rao',
        email: 'admin@accredo.edu',
        contactNumber: '+91 98765 43210',
        password: adminPasswordHash,
        isActive: true,
        mustChangePassword: false,
        roleId: rolesMap['Admin'].id,
        departmentId: deptsMap['CSE'].id
      }
    });

    const sampleUsers = [
      {
        fullName: 'Dr. Meenakshi Sundaram',
        email: 'iqac.coord@accredo.edu',
        contactNumber: '+91 98765 11111',
        roleId: rolesMap['IQAC Coordinator'].id,
        departmentId: deptsMap['CSE'].id
      },
      {
        fullName: 'Prof. Rajesh Verma',
        email: 'iqac.sub@accredo.edu',
        contactNumber: '+91 98765 22222',
        roleId: rolesMap['IQAC Sub-Incharge'].id,
        departmentId: deptsMap['ECE'].id
      },
      {
        fullName: 'Dr. Sunita Kulkarni',
        email: 'hod.cse@accredo.edu',
        contactNumber: '+91 98765 33333',
        roleId: rolesMap['HOD'].id,
        departmentId: deptsMap['CSE'].id
      },
      {
        fullName: 'Prof. Priya Sharma',
        email: 'p.sharma@accredo.edu',
        contactNumber: '+91 98765 44444',
        roleId: rolesMap['Faculty'].id,
        departmentId: deptsMap['CSE'].id
      },
      {
        fullName: 'Prof. Anand Deshmukh',
        email: 'a.deshmukh@accredo.edu',
        contactNumber: '+91 98765 55555',
        roleId: rolesMap['Faculty'].id,
        departmentId: deptsMap['IT'].id
      },
      {
        fullName: 'Dr. Kavita Patel',
        email: 'k.patel@accredo.edu',
        contactNumber: '+91 98765 66666',
        roleId: rolesMap['Faculty'].id,
        departmentId: deptsMap['ECE'].id
      },
      {
        fullName: 'Prof. Suresh Menon',
        email: 's.menon@accredo.edu',
        contactNumber: '+91 98765 77777',
        roleId: rolesMap['Faculty'].id,
        departmentId: deptsMap['ME'].id
      }
    ];

    const usersMap = { admin: adminUser };
    for (const u of sampleUsers) {
      const [usr] = await User.findOrCreate({
        where: { email: u.email },
        defaults: {
          fullName: u.fullName,
          email: u.email,
          contactNumber: u.contactNumber,
          password: facultyPasswordHash,
          isActive: true,
          mustChangePassword: false,
          roleId: u.roleId,
          departmentId: u.departmentId
        }
      });
      usersMap[u.email] = usr;
    }

    // 6. Seed Academic Years & Deadlines
    const [ay2025] = await AcademicYear.findOrCreate({
      where: { yearName: '2025–2026' },
      defaults: {
        yearName: '2025–2026',
        startDate: '2025-06-01',
        endDate: '2026-05-31',
        isActive: false,
        description: 'Academic cycle for preceding year validation and historical AQAR records'
      }
    });

    const [ay2026] = await AcademicYear.findOrCreate({
      where: { yearName: '2026–2027' },
      defaults: {
        yearName: '2026–2027',
        startDate: '2026-06-01',
        endDate: '2027-05-31',
        isActive: true,
        description: 'Current active institutional NAAC assessment cycle and evidence aggregation'
      }
    });

    const deadlines = [
      {
        academicYearId: ay2026.id,
        title: 'Curricular Planning & Course File Submission',
        dueDate: '2026-11-25',
        description: 'Submission of course outcomes, lesson plans and mapping to POs/PSOs.',
        status: 'In Progress'
      },
      {
        academicYearId: ay2026.id,
        title: 'Departmental AQAR Evidence Consolidation',
        dueDate: '2026-12-15',
        description: 'Compilation of student project reports, internships and feedback surveys.',
        status: 'Pending'
      },
      {
        academicYearId: ay2026.id,
        title: 'IQAC Criterion 1 & 2 Preliminary Audit',
        dueDate: '2027-01-10',
        description: 'Internal verification of Qualitative metrics narrative and quantitative proofs.',
        status: 'Pending'
      },
      {
        academicYearId: ay2026.id,
        title: 'Mid-Term Institutional Quality Review',
        dueDate: '2027-02-28',
        description: 'Comprehensive review by IQAC advisory board and Principal.',
        status: 'Pending'
      }
    ];

    for (const d of deadlines) {
      await AcademicDeadline.findOrCreate({
        where: { academicYearId: d.academicYearId, title: d.title },
        defaults: d
      });
    }

    // 7. Seed NAAC Framework (Criteria 1-7, expandable up to 10)
    const criteriaData = [
      {
        criterionNumber: 1,
        title: 'Curricular Aspects',
        weightage: 100,
        description: 'Curricular planning, academic flexibility, enrichment and stakeholder feedback mechanisms.',
        keyIndicators: [
          {
            indicatorNumber: '1.1',
            title: 'Curricular Planning and Implementation',
            weightage: 20,
            description: 'Institutional processes for curriculum planning, deployment and adherence to academic calendar.',
            metrics: [
              {
                metricNumber: '1.1.1',
                name: 'Curricula developed and implemented with relevance to local/national needs',
                metricType: 'Qualitative (QlM)',
                weightage: 10,
                description: 'Narrative description of curriculum design focusing on employability and entrepreneurship.',
                benchmark: 'Detailed course syllabus copies with approval minutes'
              },
              {
                metricNumber: '1.1.2',
                name: 'Percentage of programmes where syllabus revision was carried out',
                metricType: 'Quantitative (QnM)',
                weightage: 10,
                description: 'Calculate revision percentage across all active institutional departments over last 5 years.',
                benchmark: '>= 20% revision rate'
              }
            ]
          },
          {
            indicatorNumber: '1.2',
            title: 'Academic Flexibility',
            weightage: 30,
            description: 'Introduction of new courses and choice-based credit systems.',
            metrics: [
              {
                metricNumber: '1.2.1',
                name: 'Percentage of new courses introduced across all programmes',
                metricType: 'Quantitative (QnM)',
                weightage: 15,
                description: 'Course lists approved by Academic Council / BoS.',
                benchmark: '>= 15% new courses'
              },
              {
                metricNumber: '1.2.2',
                name: 'Implementation of Choice Based Credit System (CBCS) / Electives',
                metricType: 'Quantitative (QnM)',
                weightage: 15,
                description: 'Percentage of programmes offering elective choice systems.',
                benchmark: '100% implementation'
              }
            ]
          },
          {
            indicatorNumber: '1.3',
            title: 'Curriculum Enrichment',
            weightage: 30,
            description: 'Integration of cross-cutting issues like ethics, gender, values, and environment.',
            metrics: [
              {
                metricNumber: '1.3.1',
                name: 'Integration of Crosscutting Issues into Curriculum',
                metricType: 'Qualitative (QlM)',
                weightage: 10,
                description: 'List and description of courses that address ethics, human values and sustainability.',
                benchmark: 'Documented course contents and photo evidence'
              },
              {
                metricNumber: '1.3.2',
                name: 'Percentage of students undertaking field projects / internships',
                metricType: 'Quantitative (QnM)',
                weightage: 20,
                description: 'Evidence of student internship certificates and project submission reports.',
                benchmark: '>= 70% participation'
              }
            ]
          },
          {
            indicatorNumber: '1.4',
            title: 'Feedback System',
            weightage: 20,
            description: 'Structured feedback collection from students, teachers, employers, and alumni.',
            metrics: [
              {
                metricNumber: '1.4.1',
                name: 'Structured feedback collection and Action Taken Reports',
                metricType: 'Quantitative (QnM)',
                weightage: 20,
                description: 'Feedback collected, analyzed and action taken on syllabus review hosted on website.',
                benchmark: 'All 4 stakeholder groups feedback processed'
              }
            ]
          }
        ]
      },
      {
        criterionNumber: 2,
        title: 'Teaching-Learning and Evaluation',
        weightage: 350,
        description: 'Student enrollment, diversity, teacher-student ratios, pedagogical methods, and learning outcomes.',
        keyIndicators: [
          {
            indicatorNumber: '2.1',
            title: 'Student Enrolment and Profile',
            weightage: 40,
            description: 'Sanctioned intake vs actual admissions and reservation quotas.',
            metrics: [
              {
                metricNumber: '2.1.1',
                name: 'Average Enrolment Percentage',
                metricType: 'Quantitative (QnM)',
                weightage: 20,
                description: 'Average percentage of students admitted against total sanctioned seats.',
                benchmark: '>= 85%'
              },
              {
                metricNumber: '2.1.2',
                name: 'Percentage of seats filled against reserved categories',
                metricType: 'Quantitative (QnM)',
                weightage: 20,
                description: 'Admissions against SC, ST, OBC and other state reserved quotas.',
                benchmark: '>= 90% quota filled'
              }
            ]
          },
          {
            indicatorNumber: '2.2',
            title: 'Catering to Student Diversity',
            weightage: 40,
            description: 'Assessing learning levels of students and student-teacher ratio.',
            metrics: [
              {
                metricNumber: '2.2.1',
                name: 'Student - Full Time Teacher Ratio',
                metricType: 'Quantitative (QnM)',
                weightage: 40,
                description: 'Ratio of enrolled students to full-time approved teachers.',
                benchmark: '15:1 or better'
              }
            ]
          },
          {
            indicatorNumber: '2.3',
            title: 'Teaching-Learning Process',
            weightage: 50,
            description: 'Student-centric pedagogies, ICT tools and LMS utilization.',
            metrics: [
              {
                metricNumber: '2.3.1',
                name: 'Student-centric methods for experiential and participative learning',
                metricType: 'Qualitative (QlM)',
                weightage: 25,
                description: 'Experimental projects, peer learning, hackathons, and industrial visits.',
                benchmark: 'Documented logs with geo-tagged images'
              },
              {
                metricNumber: '2.3.2',
                name: 'Use of ICT-enabled tools and LMS for effective teaching',
                metricType: 'Qualitative (QlM)',
                weightage: 25,
                description: 'Smart classrooms, Google Classroom, Moodle, and digital repositories.',
                benchmark: 'E-content links and LMS analytics'
              }
            ]
          },
          {
            indicatorNumber: '2.4',
            title: 'Teacher Profile and Quality',
            weightage: 80,
            description: 'Full-time teachers against sanctioned posts and Ph.D. qualifications.',
            metrics: [
              {
                metricNumber: '2.4.1',
                name: 'Percentage of full-time teachers against sanctioned posts',
                metricType: 'Quantitative (QnM)',
                weightage: 40,
                description: 'Appointment letters and sanction orders.',
                benchmark: '>= 95%'
              },
              {
                metricNumber: '2.4.2',
                name: 'Percentage of full-time teachers with Ph.D. / NET / SLET',
                metricType: 'Quantitative (QnM)',
                weightage: 40,
                description: 'Degree certificates of faculty members.',
                benchmark: '>= 50%'
              }
            ]
          },
          {
            indicatorNumber: '2.5',
            title: 'Evaluation Process and Reforms',
            weightage: 40,
            description: 'Internal assessment transparency and grievance redressal mechanisms.',
            metrics: [
              {
                metricNumber: '2.5.1',
                name: 'Mechanism of internal/external assessment is transparent and robust',
                metricType: 'Qualitative (QlM)',
                weightage: 20,
                description: 'Rubrics, internal test schedules, and display of marks.',
                benchmark: 'Continuous internal assessment documentation'
              }
            ]
          },
          {
            indicatorNumber: '2.6',
            title: 'Student Performance and Learning Outcomes',
            weightage: 70,
            description: 'Attainment of Programme Outcomes (POs) and Course Outcomes (COs).',
            metrics: [
              {
                metricNumber: '2.6.1',
                name: 'Teachers and students are aware of POs, PSOs, and COs',
                metricType: 'Qualitative (QlM)',
                weightage: 20,
                description: 'Website display, orientation sessions, and course syllabi.',
                benchmark: 'Outcome mapping matrices'
              },
              {
                metricNumber: '2.6.2',
                name: 'Pass percentage of final year students',
                metricType: 'Quantitative (QnM)',
                weightage: 50,
                description: 'Certified university exam results sheet.',
                benchmark: '>= 90% pass rate'
              }
            ]
          },
          {
            indicatorNumber: '2.7',
            title: 'Student Satisfaction Survey',
            weightage: 30,
            description: 'National Student Satisfaction Survey conducted on NAAC portal.',
            metrics: [
              {
                metricNumber: '2.7.1',
                name: 'Online Student Satisfaction Survey (SSS)',
                metricType: 'Quantitative (QnM)',
                weightage: 30,
                description: 'Database of student mobile numbers and emails uploaded for verification.',
                benchmark: '>= 60% student response rate'
              }
            ]
          }
        ]
      },
      {
        criterionNumber: 3,
        title: 'Research, Innovations and Extension',
        weightage: 120,
        description: 'Research grants, seed money, incubation ecosystem, publications, and outreach activities.',
        keyIndicators: [
          { indicatorNumber: '3.1', title: 'Promotion of Research and Facilities', weightage: 20 },
          { indicatorNumber: '3.2', title: 'Resource Mobilization for Research', weightage: 20 },
          { indicatorNumber: '3.3', title: 'Innovation Ecosystem & Incubation', weightage: 20 },
          { indicatorNumber: '3.4', title: 'Research Publications and Awards (UGC-CARE / Scopus)', weightage: 40 },
          { indicatorNumber: '3.5', title: 'Consultancy and Corporate Training', weightage: 10 },
          { indicatorNumber: '3.6', title: 'Extension Activities (NSS / NCC / Community Outreach)', weightage: 10 }
        ]
      },
      {
        criterionNumber: 4,
        title: 'Infrastructure and Learning Resources',
        weightage: 100,
        description: 'Physical classrooms, laboratories, computing equipment, library automation, and sports facilities.',
        keyIndicators: [
          { indicatorNumber: '4.1', title: 'Physical Facilities and Smart Classrooms', weightage: 30 },
          { indicatorNumber: '4.2', title: 'Library as a Learning Resource & ILMS', weightage: 20 },
          { indicatorNumber: '4.3', title: 'IT Infrastructure and Bandwidth Availability', weightage: 30 },
          { indicatorNumber: '4.4', title: 'Maintenance of Campus Facilities and Policies', weightage: 20 }
        ]
      },
      {
        criterionNumber: 5,
        title: 'Student Support and Progression',
        weightage: 130,
        description: 'Scholarships, career counseling, competitive exams guidance, anti-ragging, and alumni engagement.',
        keyIndicators: [
          { indicatorNumber: '5.1', title: 'Student Support and Mentorship Schemes', weightage: 40 },
          { indicatorNumber: '5.2', title: 'Student Progression to Higher Studies & Placements', weightage: 40 },
          { indicatorNumber: '5.3', title: 'Student Participation in Sports and Cultural Competitions', weightage: 30 },
          { indicatorNumber: '5.4', title: 'Alumni Association Contributions and Networking', weightage: 20 }
        ]
      },
      {
        criterionNumber: 6,
        title: 'Governance, Leadership and Management',
        weightage: 100,
        description: 'Institutional vision, e-governance, faculty appraisal, financial audits, and IQAC initiatives.',
        keyIndicators: [
          { indicatorNumber: '6.1', title: 'Institutional Vision and Participative Leadership', weightage: 15 },
          { indicatorNumber: '6.2', title: 'Strategy Development and Deployment (e-Governance)', weightage: 15 },
          { indicatorNumber: '6.3', title: 'Faculty Empowerment Strategies & Financial Support', weightage: 30 },
          { indicatorNumber: '6.4', title: 'Financial Management and Internal/External Audits', weightage: 20 },
          { indicatorNumber: '6.5', title: 'Internal Quality Assurance Cell (IQAC) Quality Initiatives', weightage: 20 }
        ]
      },
      {
        criterionNumber: 7,
        title: 'Institutional Values and Best Practices',
        weightage: 100,
        description: 'Gender equity, environmental consciousness, green audits, institutional best practices, and distinctiveness.',
        keyIndicators: [
          { indicatorNumber: '7.1', title: 'Institutional Values and Social Responsibilities', weightage: 50 },
          { indicatorNumber: '7.2', title: 'Institutional Best Practices (Two distinct practices)', weightage: 30 },
          { indicatorNumber: '7.3', title: 'Institutional Distinctiveness and Unique Character', weightage: 20 }
        ]
      }
    ];

    const seededCriteria = {};
    const seededKIs = {};
    const seededMetrics = {};

    for (const cData of criteriaData) {
      const [crit] = await NaacCriterion.findOrCreate({
        where: { criterionNumber: cData.criterionNumber },
        defaults: {
          criterionNumber: cData.criterionNumber,
          title: cData.title,
          weightage: cData.weightage,
          description: cData.description
        }
      });
      seededCriteria[cData.criterionNumber] = crit;

      if (cData.keyIndicators) {
        for (const kiData of cData.keyIndicators) {
          const [ki] = await NaacKeyIndicator.findOrCreate({
            where: { criterionId: crit.id, indicatorNumber: kiData.indicatorNumber },
            defaults: {
              criterionId: crit.id,
              indicatorNumber: kiData.indicatorNumber,
              title: kiData.title,
              weightage: kiData.weightage,
              description: kiData.description || `Assessment parameters for ${kiData.title}`
            }
          });
          seededKIs[kiData.indicatorNumber] = ki;

          if (kiData.metrics) {
            for (const mData of kiData.metrics) {
              const [metric] = await NaacMetric.findOrCreate({
                where: { keyIndicatorId: ki.id, metricNumber: mData.metricNumber },
                defaults: {
                  keyIndicatorId: ki.id,
                  metricNumber: mData.metricNumber,
                  name: mData.name,
                  description: mData.description,
                  metricType: mData.metricType,
                  weightage: mData.weightage,
                  benchmark: mData.benchmark
                }
              });
              seededMetrics[mData.metricNumber] = metric;
            }
          }
        }
      }
    }

    // 8. Seed Sample Responsibility Assignments
    const sampleAssignments = [
      {
        academicYearId: ay2026.id,
        departmentId: deptsMap['CSE'].id,
        facultyId: usersMap['p.sharma@accredo.edu'].id,
        criterionId: seededCriteria[1].id,
        keyIndicatorId: seededKIs['1.1'].id,
        metricId: seededMetrics['1.1.1'].id,
        responsibilityType: 'Key Metric Indicator',
        activityTitle: 'Metric 1.1.1 Evidence & Syllabus Documentation',
        instructions: 'Compile course outcome catalogs, stakeholder BOS minutes, and mapping sheets for 2026-2027.',
        assignedDate: '2026-06-15',
        submissionDeadline: '2026-11-20',
        status: 'In Progress'
      },
      {
        academicYearId: ay2026.id,
        departmentId: deptsMap['IT'].id,
        facultyId: usersMap['a.deshmukh@accredo.edu'].id,
        criterionId: seededCriteria[1].id,
        keyIndicatorId: seededKIs['1.2'].id,
        metricId: seededMetrics['1.2.1'].id,
        responsibilityType: 'Activity Report',
        activityTitle: 'CBCS & Elective Course Allocation Report',
        instructions: 'Gather enrollment statistics for Open Electives and Value Added Courses across semesters.',
        assignedDate: '2026-07-01',
        submissionDeadline: '2026-11-15',
        status: 'In Progress'
      },
      {
        academicYearId: ay2026.id,
        departmentId: deptsMap['ECE'].id,
        facultyId: usersMap['k.patel@accredo.edu'].id,
        criterionId: seededCriteria[2].id,
        keyIndicatorId: seededKIs['2.3'].id,
        metricId: seededMetrics['2.3.1'].id,
        responsibilityType: 'Activity Report',
        activityTitle: 'Experiential & Participative Learning Report',
        instructions: 'Submit geo-tagged laboratory photographs, student seminar feedback forms, and project abstracts.',
        assignedDate: '2026-06-20',
        submissionDeadline: '2026-10-30',
        status: 'Completed',
        completionRemarks: 'All 4 semester lab manuals and project rosters verified by HOD.'
      },
      {
        academicYearId: ay2026.id,
        departmentId: deptsMap['ME'].id,
        facultyId: usersMap['s.menon@accredo.edu'].id,
        criterionId: seededCriteria[2].id,
        keyIndicatorId: seededKIs['2.4'].id,
        metricId: seededMetrics['2.4.2'].id,
        responsibilityType: 'Key Metric Indicator',
        activityTitle: 'Faculty Qualification (Ph.D. & NET) Dossier',
        instructions: 'Collect verified scanned copies of Ph.D. certificates, appointment orders and experience documents.',
        assignedDate: '2026-08-01',
        submissionDeadline: '2026-10-15',
        status: 'Overdue' // past deadline
      },
      {
        academicYearId: ay2026.id,
        departmentId: deptsMap['CSE'].id,
        facultyId: usersMap['p.sharma@accredo.edu'].id,
        criterionId: seededCriteria[1].id,
        keyIndicatorId: seededKIs['1.4'].id,
        metricId: seededMetrics['1.4.1'].id,
        responsibilityType: 'Activity Report',
        activityTitle: 'Annual Stakeholder Feedback Survey Compilation',
        instructions: 'Deploy online survey forms for students, parents, employers and alumni. Produce analysis graphs.',
        assignedDate: '2026-09-01',
        submissionDeadline: '2026-12-20',
        status: 'Assigned'
      }
    ];

    for (const a of sampleAssignments) {
      await ResponsibilityAssignment.create(a);
    }

    // 9. Initial Activity Logs
    await ActivityLog.create({
      userId: adminUser.id,
      action: 'System Initialized',
      module: 'Administration',
      details: 'ACCREDO Institutional Quality and Evidence Tracking System successfully installed and configured with baseline NAAC framework.',
      ipAddress: '127.0.0.1'
    });

    await ActivityLog.create({
      userId: adminUser.id,
      action: 'Academic Year Activated',
      module: 'Academic Year Setup',
      details: 'Activated 2026–2027 as current primary accreditation cycle.',
      ipAddress: '127.0.0.1'
    });

    console.log('Database seeded successfully with default Admin credentials (admin@accredo.edu / Admin@123).');
  } catch (error) {
    console.error('Error during database seeding:', error);
  }
};

module.exports = seedDatabase;

if (require.main === module) {
  seedDatabase(true).then(() => {
    console.log('Standalone seed finished.');
    process.exit(0);
  });
}
