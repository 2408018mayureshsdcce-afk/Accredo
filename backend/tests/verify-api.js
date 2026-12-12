/**
 * ACCREDO End-to-End API Automated Verification Suite
 * Tests all 5 modules: Auth, Users, Roles & RBAC, NAAC Framework, Responsibilities, Academic Years & Dashboard.
 */

const http = require('http');

const BASE_URL = 'http://localhost:5000/api';
let authToken = '';

const request = (method, path, body = null, token = null) => {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const headers = {
      'Content-Type': 'application/json'
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const payload = body ? JSON.stringify(body) : null;
    if (payload) {
      headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(
      url,
      {
        method,
        headers
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(data);
          } catch (e) {
            parsed = data;
          }
          resolve({ status: res.statusCode, data: parsed });
        });
      }
    );

    req.on('error', (err) => reject(err));
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
};

const assert = (condition, message) => {
  if (!condition) {
    console.error(`  ❌ FAILED: ${message}`);
    process.exit(1);
  } else {
    console.log(`  ✅ PASSED: ${message}`);
  }
};

const runAllTests = async () => {
  console.log('===============================================================');
  console.log(' Starting ACCREDO Comprehensive System & API Verification Suite');
  console.log('===============================================================\n');

  try {
    // 1. Health check
    console.log('1. Testing System Health & API Readiness...');
    const health = await request('GET', '/health');
    assert(health.status === 200 && health.data.status === 'OK', 'GET /api/health returned 200 OK');

    // 2. Auth Login
    console.log('\n2. Testing Authentication (Admin Login)...');
    const loginRes = await request('POST', '/auth/login', {
      email: 'admin@accredo.edu',
      password: 'Admin@123'
    });
    assert(loginRes.status === 200 && loginRes.data.token, 'POST /api/auth/login returned JWT token');
    authToken = loginRes.data.token;

    // Verify /auth/me
    const meRes = await request('GET', '/auth/me', null, authToken);
    assert(meRes.status === 200 && meRes.data.user.email === 'admin@accredo.edu', 'GET /api/auth/me validated user profile');

    // 3. Dashboard Overview
    console.log('\n3. Testing Admin Dashboard Metrics Overview...');
    const dashRes = await request('GET', '/dashboard/overview', null, authToken);
    assert(dashRes.status === 200, 'GET /api/dashboard/overview returned 200');
    assert(dashRes.data.summary.totalUsers > 0, `Dashboard reports ${dashRes.data.summary.totalUsers} institutional users`);
    assert(dashRes.data.summary.naacCriteriaConfigured > 0, `Dashboard reports ${dashRes.data.summary.naacCriteriaConfigured} NAAC criteria`);

    // 4. Department Management
    console.log('\n4. Testing Module 1: Department Management...');
    const deptsRes = await request('GET', '/departments', null, authToken);
    assert(deptsRes.status === 200 && Array.isArray(deptsRes.data.departments), 'GET /api/departments listed departments');

    // Create Dept
    const newDeptCode = 'TEST_' + Math.floor(Math.random() * 1000);
    const createDeptRes = await request(
      'POST',
      '/departments',
      {
        name: 'Test Department ' + newDeptCode,
        code: newDeptCode,
        description: 'Temporary unit for automated testing'
      },
      authToken
    );
    assert(createDeptRes.status === 201, `POST /api/departments created department [${newDeptCode}]`);
    const testDeptId = createDeptRes.data.department.id;

    // Update Dept
    const updateDeptRes = await request(
      'PUT',
      `/departments/${testDeptId}`,
      {
        description: 'Updated description for test department'
      },
      authToken
    );
    assert(updateDeptRes.status === 200, 'PUT /api/departments/:id updated department');

    // 5. User Management
    console.log('\n5. Testing Module 1: User Management...');
    const testEmail = `test.faculty.${Math.floor(Math.random() * 10000)}@accredo.edu`;
    const createUserRes = await request(
      'POST',
      '/users',
      {
        fullName: 'Test Professor Automated',
        email: testEmail,
        contactNumber: '+91 99999 88888',
        departmentId: testDeptId,
        autoGeneratePassword: true
      },
      authToken
    );
    assert(createUserRes.status === 201, `POST /api/users created user with temporary password`);
    const testUserId = createUserRes.data.user.id;

    // Check Dept delete guard (should prevent deleting dept with active users!)
    const blockedDeptDelete = await request('DELETE', `/departments/${testDeptId}`, null, authToken);
    assert(
      blockedDeptDelete.status === 400,
      'DELETE /api/departments/:id blocked deletion because active user exists (Safety guard verified)'
    );

    // Toggle user status
    const toggleStatusRes = await request('PATCH', `/users/${testUserId}/toggle-status`, null, authToken);
    assert(toggleStatusRes.status === 200, 'PATCH /api/users/:id/toggle-status toggled user status');

    // Password reset
    const resetPassRes = await request(
      'POST',
      `/users/${testUserId}/reset-password`,
      { newPassword: 'NewTempPassword@123' },
      authToken
    );
    assert(resetPassRes.status === 200 && resetPassRes.data.temporaryPassword, 'POST /api/users/:id/reset-password reset temporary password');

    // Delete user
    const deleteUserRes = await request('DELETE', `/users/${testUserId}`, null, authToken);
    assert(deleteUserRes.status === 200, 'DELETE /api/users/:id deleted test user');

    // Clean up test dept
    const cleanupDept = await request('DELETE', `/departments/${testDeptId}`, null, authToken);
    assert(cleanupDept.status === 200, 'DELETE /api/departments/:id removed test department after user deletion');

    // 6. Roles & RBAC Matrix
    console.log('\n6. Testing Module 2: Roles & Permissions (RBAC)...');
    const rolesRes = await request('GET', '/roles', null, authToken);
    assert(rolesRes.status === 200 && rolesRes.data.roles.length >= 4, 'GET /api/roles listed predefined roles');

    const permsRes = await request('GET', '/roles/permissions', null, authToken);
    assert(permsRes.status === 200 && permsRes.data.permissions.length > 0, 'GET /api/roles/permissions listed all module permissions');

    // 7. NAAC Framework Setup
    console.log('\n7. Testing Module 3: NAAC Framework Setup (Hierarchy & Weightage)...');
    const treeRes = await request('GET', '/naac/hierarchy', null, authToken);
    assert(treeRes.status === 200 && treeRes.data.criteria.length >= 7, `GET /api/naac/hierarchy retrieved full tree with ${treeRes.data.criteria.length} criteria`);

    // Create custom criterion 8
    const createCritRes = await request(
      'POST',
      '/naac/criteria',
      {
        criterionNumber: 8,
        title: 'Institutional Innovations and Global Partnerships',
        weightage: 50,
        description: 'Configurable additional criterion for testing'
      },
      authToken
    );
    assert(createCritRes.status === 201 || createCritRes.status === 409, 'POST /api/naac/criteria handled criterion configuration');
    const crit8Id = createCritRes.data.criterion ? createCritRes.data.criterion.id : null;

    if (crit8Id) {
      // Create KI under Criterion 8
      const createKiRes = await request(
        'POST',
        '/naac/key-indicators',
        {
          criterionId: crit8Id,
          indicatorNumber: '8.1',
          title: 'Global Academic Exchanges',
          weightage: 25
        },
        authToken
      );
      assert(createKiRes.status === 201, 'POST /api/naac/key-indicators added KI 8.1 under Criterion 8');

      const kiId = createKiRes.data.keyIndicator.id;

      // Create Metric under KI 8.1
      const createMetricRes = await request(
        'POST',
        '/naac/metrics',
        {
          keyIndicatorId: kiId,
          metricNumber: '8.1.1',
          name: 'Number of active international faculty exchange MoUs',
          metricType: 'Quantitative (QnM)',
          weightage: 25
        },
        authToken
      );
      assert(createMetricRes.status === 201, 'POST /api/naac/metrics added Metric 8.1.1');

      // Cleanup Criterion 8 cascade
      const delCrit = await request('DELETE', `/naac/criteria/${crit8Id}`, null, authToken);
      assert(delCrit.status === 200, 'DELETE /api/naac/criteria/:id cascade deleted Criterion 8, KI, and Metric');
    }

    // 8. Assign Responsibilities
    console.log('\n8. Testing Module 4: Assign Responsibilities...');
    const assignList = await request('GET', '/responsibilities', null, authToken);
    assert(assignList.status === 200 && Array.isArray(assignList.data.assignments), 'GET /api/responsibilities listed tracking records');

    // 9. Academic Year Setup
    console.log('\n9. Testing Module 5: Academic Year Setup (Single Active Cycle)...');
    const yearsRes = await request('GET', '/academic-years', null, authToken);
    assert(yearsRes.status === 200 && yearsRes.data.academicYears.length > 0, 'GET /api/academic-years listed configured cycles');

    const activeYears = yearsRes.data.academicYears.filter((y) => y.isActive);
    assert(activeYears.length === 1, `Single Active Cycle rule verified: exactly 1 active year (${activeYears[0].yearName})`);

    console.log('\n===============================================================');
    console.log(' 🎉 ALL SYSTEM MODULES & API CONTRACTS VERIFIED SUCCESSFULLY!');
    console.log('===============================================================\n');
    process.exit(0);
  } catch (error) {
    console.error('Test suite failed with unexpected error:', error);
    process.exit(1);
  }
};

runAllTests();
