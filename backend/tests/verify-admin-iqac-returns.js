/**
 * Deep functional verification covering:
 *  1. ALL Admin functionality (dashboard, users, departments, roles/permissions, NAAC criteria/KI/metrics,
 *     responsibilities, academic years & deadlines)
 *  2. IQAC Coordinator -> IQAC Sub-Incharge return flows (BOTH Metric Reports AND Activities)
 *     verifying exact written remarks/descriptions propagate to Sub-Incharge, notifications,
 *     forward-to-faculty, and resubmission back to Coordinator -> Central Repository
 *  3. HOD, Faculty, and Principal portal functions & exports
 */
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const EmbeddedPostgres = require('embedded-postgres').default;

const BACKEND_DIR = path.resolve(__dirname, '..');
const API_PORT = 5077;
const BASE = `http://127.0.0.1:${API_PORT}/api`;

let passed = 0;
let failed = 0;
const failures = [];

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function req(method, urlPath, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch (_) {}
  return { status: res.status, json, text };
}

function check(label, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${label}`);
  } else {
    failed++;
    failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
    console.error(`  [FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

async function login(email, password) {
  const r = await req('POST', '/auth/login', { body: { email, password } });
  return r;
}

(async () => {
  const pgPort = await getFreePort();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'accredo-deep-pg-'));
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'postgres',
    password: 'deep_verify_pass',
    port: pgPort,
    persistent: false,
    initdbFlags: ['-E', 'UTF8', '--locale=C']
  });

  const env = {
    ...process.env,
    NODE_ENV: 'test',
    PORT: String(API_PORT),
    DB_HOST: '127.0.0.1',
    DB_PORT: String(pgPort),
    DB_NAME: 'accredo_deep_test',
    DB_USER: 'postgres',
    DB_PASSWORD: 'deep_verify_pass',
    DB_SSL: 'false',
    DATABASE_URL: '',
    JWT_SECRET: 'deep_verify_jwt_secret',
    CLOUDINARY_MOCK_MODE: 'true',
    SKIP_STARTUP_SYNC: 'true',
    SKIP_STARTUP_SEED: 'false'
  };

  let server;
  try {
    await pg.initialise();
    await pg.start();
    await pg.createDatabase('accredo_deep_test');

    const cli = path.join(BACKEND_DIR, 'node_modules/sequelize-cli/lib/sequelize');
    execFileSync(process.execPath, [cli, 'db:migrate'], { cwd: BACKEND_DIR, env, stdio: 'pipe' });

    server = spawn(process.execPath, ['src/server.js'], { cwd: BACKEND_DIR, env, stdio: 'pipe' });
    let ready = false;
    for (let i = 0; i < 120; i++) {
      try {
        const h = await fetch(`${BASE}/health`);
        if (h.ok) { ready = true; break; }
      } catch (_) {}
      await new Promise((r) => setTimeout(r, 250));
    }
    if (!ready) throw new Error('Backend failed to become ready');

    // ─── AUTH TOKENS ───
    const adminLogin = await login('admin@accredo.edu', 'Admin@123');
    const coordLogin = await login('iqac.coord@accredo.edu', 'Faculty@123');
    const subLogin = await login('iqac.sub@accredo.edu', 'Faculty@123');
    const hodLogin = await login('hod.cse@accredo.edu', 'Faculty@123');
    const facLogin = await login('p.sharma@accredo.edu', 'Faculty@123');
    const prinLogin = await login('principal@accredo.edu', 'Faculty@123');

    const T_ADMIN = adminLogin.json?.token;
    const T_COORD = coordLogin.json?.token;
    const T_SUB = subLogin.json?.token;
    const T_HOD = hodLogin.json?.token;
    const T_FAC = facLogin.json?.token;
    const T_PRIN = prinLogin.json?.token;

    check('All 6 role logins succeed', Boolean(T_ADMIN && T_COORD && T_SUB && T_HOD && T_FAC && T_PRIN));

    // =========================================================================
    // SECTION 1: ALL ADMIN FUNCTIONALITY
    // =========================================================================
    console.log('\n=== SECTION 1: ALL ADMIN FUNCTIONALITY ===');
    const dash = await req('GET', '/dashboard/overview', { token: T_ADMIN });
    check('Admin dashboard overview loads with stats & audit logs', dash.status === 200 && dash.json?.success === true && dash.json?.summary?.totalUsers >= 11 && Array.isArray(dash.json?.recentActivities), JSON.stringify(Object.keys(dash.json || {})));

    // 1a. Roles & Permissions CRUD
    const rolesRes = await req('GET', '/roles', { token: T_ADMIN });
    const permsRes = await req('GET', '/roles/permissions', { token: T_ADMIN });
    check('Admin lists roles & permissions matrix', rolesRes.status === 200 && permsRes.status === 200 && (permsRes.json?.permissions?.length || 0) > 0);

    const newRole = await req('POST', '/roles', {
      token: T_ADMIN,
      body: { name: 'NAAC Auditor', description: 'Internal QA auditor role for test' }
    });
    check('Admin creates custom role', newRole.status === 201 && newRole.json?.role?.id > 0, newRole.text);
    const customRoleId = newRole.json?.role?.id;

    const firstPermId = permsRes.json.permissions[0].id;
    const updPerms = await req('PUT', `/roles/${customRoleId}/permissions`, {
      token: T_ADMIN,
      body: { permissionIds: [firstPermId] }
    });
    check('Admin updates role permissions matrix', updPerms.status === 200 && updPerms.json?.success === true, updPerms.text);

    // 1b. Departments CRUD
    const newDept = await req('POST', '/departments', {
      token: T_ADMIN,
      body: { name: 'Artificial Intelligence & Data Science', code: 'AIDS', description: 'AI & DS Dept' }
    });
    check('Admin creates new department', newDept.status === 201 && newDept.json?.department?.id > 0, newDept.text);
    const deptId = newDept.json?.department?.id;

    const editDept = await req('PUT', `/departments/${deptId}`, {
      token: T_ADMIN,
      body: { name: 'AI & Data Science', code: 'AIDS', description: 'Updated AI & DS Dept' }
    });
    check('Admin edits department', editDept.status === 200 && editDept.json?.department?.name === 'AI & Data Science', editDept.text);

    // 1c. User Management CRUD (create -> edit -> assign role -> reset password -> deactivate -> reactivate -> delete)
    const facultyRole = rolesRes.json.roles.find((r) => r.name === 'Faculty');
    const createdUser = await req('POST', '/users', {
      token: T_ADMIN,
      body: {
        fullName: 'Dr. Kavita Rao',
        email: 'k.rao@accredo.edu',
        departmentId: String(deptId),
        roleId: String(facultyRole.id),
        autoGeneratePassword: true
      }
    });
    check('Admin creates user with auto temp password', createdUser.status === 201 && Boolean(createdUser.json?.generatedPassword), createdUser.text);
    const userId = createdUser.json?.user?.id;

    const editUser = await req('PUT', `/users/${userId}`, {
      token: T_ADMIN,
      body: { fullName: 'Dr. Kavita R. Rao', email: 'k.rao@accredo.edu', departmentId: deptId, roleId: facultyRole.id }
    });
    check('Admin edits user profile', editUser.status === 200 && editUser.json?.user?.fullName === 'Dr. Kavita R. Rao', editUser.text);

    const assignRole = await req('POST', '/roles/assign-user', {
      token: T_ADMIN,
      body: { userId, roleId: customRoleId }
    });
    check('Admin reassigns user role via Roles module', assignRole.status === 200 && assignRole.json?.success, assignRole.text);

    // Reassign back to Faculty
    await req('POST', '/roles/assign-user', { token: T_ADMIN, body: { userId, roleId: facultyRole.id } });

    const toggleOff = await req('PATCH', `/users/${userId}/toggle-status`, { token: T_ADMIN });
    check('Admin deactivates user', toggleOff.status === 200 && (toggleOff.json?.isActive === false || toggleOff.json?.user?.isActive === false), toggleOff.text);
    const toggleOn = await req('PATCH', `/users/${userId}/toggle-status`, { token: T_ADMIN });
    check('Admin reactivates user', toggleOn.status === 200 && (toggleOn.json?.isActive === true || toggleOn.json?.user?.isActive === true), toggleOn.text);

    const resetPw = await req('POST', `/users/${userId}/reset-password`, { token: T_ADMIN });
    check('Admin resets user password', resetPw.status === 200 && Boolean(resetPw.json?.temporaryPassword));

    const delUser = await req('DELETE', `/users/${userId}`, { token: T_ADMIN });
    check('Admin deletes unused user', delUser.status === 200);

    const delDept = await req('DELETE', `/departments/${deptId}`, { token: T_ADMIN });
    check('Admin deletes empty department', delDept.status === 200);

    // 1d. NAAC Framework Hierarchy CRUD (Key Indicator + Metric + Edit + Delete)
    const hierRes = await req('GET', '/naac/hierarchy', { token: T_ADMIN });
    check('Admin loads NAAC 1-10 hierarchy', hierRes.status === 200 && hierRes.json?.criteria?.length === 10);
    const crit1 = hierRes.json.criteria[0];

    const newKi = await req('POST', '/naac/key-indicators', {
      token: T_ADMIN,
      body: { criterionId: crit1.id, indicatorNumber: '1.9', title: 'Test Academic Audit KI', description: 'QA test KI', weightage: 15 }
    });
    check('Admin adds NAAC Key Indicator', newKi.status === 201 && newKi.json?.keyIndicator?.id > 0, newKi.text);
    const kiId = newKi.json?.keyIndicator?.id;

    const editKi = await req('PUT', `/naac/key-indicators/${kiId}`, {
      token: T_ADMIN,
      body: { indicatorNumber: '1.9', title: 'Test Academic Audit KI (Updated)', weightage: 20 }
    });
    check('Admin edits NAAC Key Indicator', editKi.status === 200, editKi.text);

    const newMet = await req('POST', '/naac/metrics', {
      token: T_ADMIN,
      body: {
        keyIndicatorId: kiId,
        metricNumber: '1.9.1',
        name: 'Internal Curriculum Audit Compliance',
        metricType: 'Quantitative (QnM)',
        weightage: 10,
        benchmark: '100% yearly audit'
      }
    });
    check('Admin adds NAAC Metric', newMet.status === 201 && newMet.json?.metric?.id > 0, newMet.text);
    const metId = newMet.json?.metric?.id;

    const editMet = await req('PUT', `/naac/metrics/${metId}`, {
      token: T_ADMIN,
      body: { metricNumber: '1.9.1', name: 'Internal Curriculum Audit Compliance (Revised)', metricType: 'Quantitative (QnM)', weightage: 12 }
    });
    check('Admin edits NAAC Metric', editMet.status === 200, editMet.text);

    const delMet = await req('DELETE', `/naac/metrics/${metId}`, { token: T_ADMIN });
    const delKi = await req('DELETE', `/naac/key-indicators/${kiId}`, { token: T_ADMIN });
    check('Admin deletes NAAC Metric & Key Indicator cleanly', delMet.status === 200 && delKi.status === 200);

    // 1e. Academic Years & Deadlines CRUD + Activate toggle
    const yearsRes = await req('GET', '/academic-years', { token: T_ADMIN });
    check('Admin lists academic years', yearsRes.status === 200 && yearsRes.json?.academicYears?.length >= 1);
    const origActiveYear = yearsRes.json.academicYears.find((y) => y.isActive);

    const newYear = await req('POST', '/academic-years', {
      token: T_ADMIN,
      body: { yearName: '2027-2028', startDate: '2027-06-01', endDate: '2028-05-31', description: 'Future cycle', setAsActive: false }
    });
    check('Admin creates new academic year', newYear.status === 201 && newYear.json?.academicYear?.id > 0, newYear.text);
    const newYearId = newYear.json?.academicYear?.id;

    const setActive = await req('PATCH', `/academic-years/${newYearId}/set-active`, { token: T_ADMIN });
    check('Admin switches active academic year', setActive.status === 200);
    // Switch back to original active year so rest of test runs on seeded active year
    await req('PATCH', `/academic-years/${origActiveYear.id}/set-active`, { token: T_ADMIN });

    const newDl = await req('POST', `/academic-years/${origActiveYear.id}/deadlines`, {
      token: T_ADMIN,
      body: { title: 'AQAR Internal Verification Cutoff', dueDate: '2027-03-15', description: 'All criteria verified', status: 'Pending' }
    });
    check('Admin adds academic deadline', newDl.status === 201 && newDl.json?.deadline?.id > 0, newDl.text);
    const dlId = newDl.json?.deadline?.id;
    const updDl = await req('PUT', `/academic-years/deadlines/${dlId}`, {
      token: T_ADMIN,
      body: { title: 'AQAR Internal Verification Cutoff (Final)', dueDate: '2027-03-20', status: 'In Progress' }
    });
    const delDl = await req('DELETE', `/academic-years/deadlines/${dlId}`, { token: T_ADMIN });
    check('Admin edits & deletes academic deadline', updDl.status === 200 && delDl.status === 200);

    // 1f. Responsibilities CRUD
    const deptsRes = await req('GET', '/departments', { token: T_ADMIN });
    const cseDept = deptsRes.json.departments.find((d) => d.code === 'CSE');
    const newResp = await req('POST', '/responsibilities', {
      token: T_ADMIN,
      body: {
        academicYearId: origActiveYear.id,
        departmentId: cseDept.id,
        facultyId: facLogin.json.user.id,
        criterionId: crit1.id,
        responsibilityType: 'Activity Report',
        activityTitle: 'Annual NAAC Orientation Seminar',
        instructions: 'Submit attendance and outcome report',
        submissionDeadline: '2027-02-28'
      }
    });
    check('Admin creates NAAC responsibility assignment', newResp.status === 201, newResp.text);
    const respId = newResp.json?.assignments?.[0]?.id || newResp.json?.assignment?.id;
    const updRespStatus = await req('PATCH', `/responsibilities/${respId}/status`, {
      token: T_ADMIN,
      body: { status: 'In Progress', completionRemarks: 'Started planning' }
    });
    const delResp = await req('DELETE', `/responsibilities/${respId}`, { token: T_ADMIN });
    check('Admin updates status & deletes responsibility assignment', updRespStatus.status === 200 && delResp.status === 200);

    // =========================================================================
    // SECTION 2: IQAC COORDINATOR -> SUB-INCHARGE RETURN WITH DESCRIPTION
    // =========================================================================
    console.log('\n=== SECTION 2: IQAC COORDINATOR -> SUB-INCHARGE RETURN FLOWS ===');

    // 2A. METRIC REPORT RETURN: Coordinator returns a submitted report with a specific change description
    const coordReports = await req('GET', '/iqac/metric-reports', { token: T_COORD });
    const submittableReport = (coordReports.json?.reports || []).find(
      (r) => r.status === 'Submitted to Coordinator' || r.status === 'Under Evaluation'
    );
    check('IQAC Coordinator sees submitted metric report in queue', Boolean(submittableReport));

    const coordMetricChangeDesc = 'CORRECTION REQUIRED: Reconcile 3.2.1 participant total (48 vs 52 on attendance sheet) and attach Principal-signed innovation grant letter.';
    const startEval = await req('POST', `/iqac/metric-reports/${submittableReport.id}/start-evaluation`, { token: T_COORD });
    check('IQAC Coordinator starts evaluation (status -> Under Evaluation)', startEval.status === 200 && startEval.json?.report?.status === 'Under Evaluation', startEval.text);

    // Verify empty suggestions are rejected
    const emptyReturn = await req('POST', `/iqac/metric-reports/${submittableReport.id}/evaluate`, {
      token: T_COORD,
      body: { decision: 'Return', suggestions: '   ' }
    });
    check('IQAC Coordinator cannot return metric report without description', emptyReturn.status === 400);

    const returnReportRes = await req('POST', `/iqac/metric-reports/${submittableReport.id}/evaluate`, {
      token: T_COORD,
      body: { decision: 'Return', suggestions: coordMetricChangeDesc }
    });
    check(
      'IQAC Coordinator returns metric report with written description',
      returnReportRes.status === 200 &&
        returnReportRes.json?.report?.status === 'Returned' &&
        returnReportRes.json?.report?.coordinatorSuggestions === coordMetricChangeDesc,
      returnReportRes.text
    );

    // Now verify IQAC Sub-Incharge receives it in ALL 3 places:
    // (1) Sub-Incharge Dashboard alert banner data (`recentReturned`)
    const subDash = await req('GET', '/subincharge/dashboard', { token: T_SUB });
    const dashReturned = (subDash.json?.recentReturned || []).find((r) => r.id === submittableReport.id);
    check(
      'Sub-Incharge Dashboard shows returned report with exact IQAC description',
      Boolean(dashReturned) && dashReturned.coordinatorSuggestions === coordMetricChangeDesc
    );

    // (2) Sub-Incharge Returned Reports Center (`GET /subincharge/reports?status=Returned`)
    const subReturnedList = await req('GET', '/subincharge/reports?status=Returned', { token: T_SUB });
    const retItem = (subReturnedList.json?.reports || []).find((r) => r.id === submittableReport.id);
    check(
      'Sub-Incharge Returned Reports Center receives report with exact IQAC description & review history',
      Boolean(retItem) &&
        retItem.coordinatorSuggestions === coordMetricChangeDesc &&
        (retItem.history || []).some((h) => h.action === 'Returned with Suggestions' && h.remarks === coordMetricChangeDesc),
      subReturnedList.text.slice(0, 200)
    );

    // (3) Sub-Incharge Notifications contain the exact IQAC description
    const subNotifs = await req('GET', '/notifications?limit=20', { token: T_SUB });
    const metricReturnNotif = (subNotifs.json?.notifications || []).find(
      (n) => n.entityType === 'MetricReport' && n.entityId === submittableReport.id && (n.message || '').includes(coordMetricChangeDesc)
    );
    check('Sub-Incharge receives notification containing exact IQAC description', Boolean(metricReturnNotif));

    // (4) Sub-Incharge forwards the IQAC description to Faculty (KMI marked Needs Correction) -> Faculty sees IQAC feedback -> resubmits -> Sub-Incharge re-verifies -> Resubmits v2 -> Coordinator accepts & finalizes!
    const kmiItemIds = (retItem?.items || []).map((i) => i.kmiSubmissionId).filter(Boolean);
    if (kmiItemIds.length > 0) {
      const fwdFac = await req('POST', `/subincharge/reports/${submittableReport.id}/forward-to-faculty`, {
        token: T_SUB,
        body: { kmiSubmissionIds: [kmiItemIds[0]], forwardingRemarks: coordMetricChangeDesc }
      });
      check('Sub-Incharge forwards IQAC return feedback to Faculty', fwdFac.status === 200 && fwdFac.json?.forwardedCount === 1, fwdFac.text);

      // Check Sub-Incharge cannot resubmit report while a bundled KMI is still Needs Correction
      const blockedResubmit = await req('POST', `/subincharge/reports/${submittableReport.id}/resubmit`, {
        token: T_SUB,
        body: { observations: 'Premature resubmit', resubmissionNotes: 'Should be blocked' }
      });
      check('Sub-Incharge blocked from resubmitting until Faculty KMI is re-verified (409)', blockedResubmit.status === 409, blockedResubmit.text);

      // Check Faculty KMI detail contains the exact IQAC feedback
      const kmiCheck = await req('GET', `/subincharge/kmis/submissions/${kmiItemIds[0]}`, { token: T_SUB });
      check(
        'Bundled KMI carries exact forwarded IQAC description & Needs Correction status',
        kmiCheck.json?.submission?.status === 'Needs Correction' &&
          (kmiCheck.json?.submission?.verificationRemarks || '').includes(coordMetricChangeDesc)
      );

      // Re-verify KMI so Sub-Incharge can resubmit the metric report
      const reverify = await req('POST', `/subincharge/kmis/submissions/${kmiItemIds[0]}/verify`, {
        token: T_SUB,
        body: { status: 'Verified', remarks: 'Reconciled count to 52 and verified grant letter.' }
      });
      check('Sub-Incharge re-verifies corrected KMI', reverify.status === 200 && reverify.json?.submission?.status === 'Verified', reverify.text);
    }

    const resubmitRep = await req('POST', `/subincharge/reports/${submittableReport.id}/resubmit`, {
      token: T_SUB,
      body: {
        observations: 'Reconciled QnM participant total to 52 matching attendance register and verified signed grant letter.',
        resubmissionNotes: 'Addressed Coordinator directive on participant total and grant endorsement.'
      }
    });
    check(
      'Sub-Incharge revises & resubmits metric report to Coordinator (version incremented)',
      resubmitRep.status === 200 &&
        resubmitRep.json?.report?.status === 'Submitted to Coordinator' &&
        resubmitRep.json?.report?.version >= 2,
      resubmitRep.text
    );

    // Coordinator accepts & finalizes the revised v2 report into Central Repository
    const finalizeRep = await req('POST', `/iqac/metric-reports/${submittableReport.id}/evaluate`, {
      token: T_COORD,
      body: {
        decision: 'Accept',
        suggestions: 'Reconciled figures verified. Approved for Central Repository.',
        completenessChecklist: {
          subMetricsVerified: true,
          evidenceAuthenticityChecked: true,
          quantitativeTotalsReconciled: true,
          qualitativeNarrativeBenchmarked: true
        }
      }
    });
    check('IQAC Coordinator accepts & finalizes revised v2 report', finalizeRep.status === 200 && finalizeRep.json?.report?.status === 'Finalized', finalizeRep.text);

    const repoAfterMetric = await req('GET', '/iqac/repository?entryType=Metric%20Report', { token: T_COORD });
    check(
      'Finalized metric report appears in Central Repository',
      repoAfterMetric.status === 200 && (repoAfterMetric.json?.entries || []).some((e) => e.sourceId === submittableReport.id)
    );

    // 2B. ACTIVITY RETURN: Coordinator returns an Activity to IQAC Sub-Incharge with written remarks
    const coordActs = await req('GET', '/iqac/activities?scope=queue', { token: T_COORD });
    const coordAct = coordActs.json?.activities?.[0];
    check('IQAC Coordinator has an activity waiting in review queue', Boolean(coordAct));

    const coordActRemark = 'ACTIVITY REVISION NEEDED: Please verify speaker designation letter and confirm NAAC metric mapping before approval.';
    const returnAct = await req('POST', `/activities/${coordAct.id}/review`, {
      token: T_COORD,
      body: { action: 'return', remarks: coordActRemark }
    });
    check('IQAC Coordinator returns activity to Sub-Incharge with remarks', returnAct.status === 200, returnAct.text);

    // Check Sub-Incharge sees the returned activity in their queue with exact remarks & returnedFromStage === 'iqac_coord'
    const subActs = await req('GET', '/iqac/activities?scope=queue', { token: T_SUB });
    const returnedActRow = (subActs.json?.activities || []).find((a) => a.id === coordAct.id);
    check(
      'Sub-Incharge Activity Queue shows returned activity with exact IQAC remarks & returnedFromStage=iqac_coord',
      Boolean(returnedActRow) &&
        returnedActRow.returnedFromStage === 'iqac_coord' &&
        returnedActRow.returnRemarks === coordActRemark
    );

    const subActDetail = await req('GET', `/activities/${coordAct.id}`, { token: T_SUB });
    check(
      'Sub-Incharge Activity Detail shows exact IQAC remarks, canReview=true, and review history entry',
      subActDetail.status === 200 &&
        subActDetail.json?.permissions?.canReview === true &&
        subActDetail.json?.activity?.returnRemarks === coordActRemark &&
        (subActDetail.json?.activity?.reviews || []).some((rev) => rev.action === 'Returned' && rev.remarks === coordActRemark)
    );

    const subNotifsAfterAct = await req('GET', '/notifications?limit=20', { token: T_SUB });
    check(
      'Sub-Incharge receives notification for returned activity containing exact IQAC remarks',
      (subNotifsAfterAct.json?.notifications || []).some((n) => n.activityId === coordAct.id && (n.message || '').includes(coordActRemark))
    );

    // Sub-Incharge re-verifies and forwards back to Coordinator -> Coordinator approves -> Principal approves
    const subFwdBack = await req('POST', `/activities/${coordAct.id}/review`, {
      token: T_SUB,
      body: { action: 'forward', remarks: 'Speaker designation letter and NAAC mapping confirmed.' }
    });
    check('Sub-Incharge re-verifies and forwards activity back to Coordinator', subFwdBack.status === 200);

    const coordApproveAct = await req('POST', `/activities/${coordAct.id}/review`, {
      token: T_COORD,
      body: { action: 'forward', remarks: 'Approved for Central Repository and forwarded to Principal.' }
    });
    check('IQAC Coordinator approves & forwards activity to Principal', coordApproveAct.status === 200, coordApproveAct.text);

    const prinApproveAct = await req('POST', `/activities/${coordAct.id}/review`, {
      token: T_PRIN,
      body: { action: 'forward', remarks: 'Final institutional approval granted.' }
    });
    check('Principal grants final approval & publishes activity', prinApproveAct.status === 200, prinApproveAct.text);

    // =========================================================================
    // SECTION 3: HOD, FACULTY & EXPORT ENDPOINTS
    // =========================================================================
    console.log('\n=== SECTION 3: HOD, FACULTY, AND EXPORTS ===');
    const [hodDash, hodQueue, hodActs, hodFac, hodHist] = await Promise.all([
      req('GET', '/hod/dashboard', { token: T_HOD }),
      req('GET', '/hod/queue', { token: T_HOD }),
      req('GET', '/hod/activities', { token: T_HOD }),
      req('GET', '/hod/faculty', { token: T_HOD }),
      req('GET', '/hod/history', { token: T_HOD })
    ]);
    check(
      'All 5 HOD portal endpoints succeed',
      [hodDash, hodQueue, hodActs, hodFac, hodHist].every((r) => r.status === 200)
    );

    const [facDash, facActs, facActMeta, facKmis, facMeta] = await Promise.all([
      req('GET', '/activities/dashboard', { token: T_FAC }),
      req('GET', '/activities/mine', { token: T_FAC }),
      req('GET', '/activities/meta', { token: T_FAC }),
      req('GET', '/kmi/mine', { token: T_FAC }),
      req('GET', '/kmi/meta', { token: T_FAC })
    ]);
    check(
      'All 5 Faculty portal endpoints succeed',
      [facDash, facActs, facActMeta, facKmis, facMeta].every((r) => r.status === 200)
    );

    const [coordExport, subExport, subRepo] = await Promise.all([
      req('GET', '/iqac/reports/overview', { token: T_COORD }),
      req('GET', '/subincharge/reports/overview', { token: T_SUB }),
      req('GET', '/iqac/repository', { token: T_SUB })
    ]);
    check(
      'IQAC Coordinator & Sub-Incharge Reports Overview + Central Repository succeed',
      [coordExport, subExport, subRepo].every((r) => r.status === 200)
    );

    console.log(`\n========================================`);
    console.log(`DEEP VERIFICATION: ${passed} passed, ${failed} failed`);
    console.log(`========================================`);
    if (failures.length) {
      console.error('Failures:', failures);
      process.exitCode = 1;
    }
  } finally {
    if (server) {
      server.kill();
      await new Promise((r) => setTimeout(r, 400));
    }
    await Promise.race([pg.stop().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
    try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (_) {}
    process.exit(failed > 0 ? 1 : 0);
  }
})();
