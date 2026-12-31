/**
 * Task 2 Verification: Cloudinary Signed Uploads, Server Validation, Metadata Persistence,
 * DB-Failure Rollback Deletion, Authenticated Delivery, and Role-Based Access Control.
 */
process.env.NODE_ENV = 'test';
process.env.CLOUDINARY_MOCK_MODE = 'true';

const http = require('http');
const app = require('../src/app');
const { sequelize, ActivityDocument } = require('../src/models');
const cloudinaryStorage = require('../src/services/cloudinaryStorage');
const seedDatabase = require('../src/seeders/seed');
const ensureAdmin = require('../src/seeders/ensureAdmin');
const seedWorkflowDemo = require('../src/seeders/seedWorkflowDemo');
const { ensureFramework, ensureKmiDemo, backfillRepository } = require('../src/seeders/seedIqac');

let passed = 0;
let failed = 0;
const ok = (label, cond, detail = '') => {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${label} ${detail}`);
  }
};

// Valid minimal magic-byte payloads for each allowed type
const PDF_B64 = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF').toString('base64');
const PNG_B64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]).toString('base64');
const DOCX_B64 = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x08, 0x00]).toString('base64');
const XLSX_B64 = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x06, 0x00, 0x08, 0x00]).toString('base64');

(async () => {
  await sequelize.authenticate();
  await sequelize.ensureCompatibleSchema();
  await sequelize.sync();
  await seedDatabase(false);
  await ensureAdmin();
  await seedWorkflowDemo();
  await ensureFramework();
  await ensureKmiDemo();
  await backfillRepository();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const API = `http://127.0.0.1:${port}/api`;

  const call = async (method, path, token, body) => {
    const res = await fetch(API + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    let json = null;
    try { json = await res.json(); } catch (_) {}
    return { status: res.status, json, res };
  };

  const login = async (email, password) =>
    (await call('POST', '/auth/login', null, { email, password })).json?.token;

  try {
    const T = {
      admin: await login('admin@accredo.edu', 'Admin@123'),
      faculty: await login('p.sharma@accredo.edu', 'Faculty@123'),
      otherFaculty: await login('s.menon@accredo.edu', 'Faculty@123'),
      hod: await login('hod.cse@accredo.edu', 'Faculty@123'),
      sub: await login('iqac.sub@accredo.edu', 'Faculty@123'),
      coord: await login('iqac.coord@accredo.edu', 'Faculty@123'),
      principal: await login('principal@accredo.edu', 'Faculty@123')
    };

    console.log('\n1. Creating draft activity for upload tests');
    const created = await call('POST', '/activities', T.faculty, { title: 'Cloudinary Test Workshop' });
    ok('Faculty creates draft activity', created.status === 201 && Boolean(created.json?.activity?.id));
    const actId = created.json.activity.id;

    console.log('\n2. Signed upload endpoint & RBAC');
    const signConfidential = await call('POST', '/files/sign', T.faculty, {
      targetType: 'activity',
      activityId: actId,
      docType: 'Attendance Sheet',
      fileName: 'attendance.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048
    });
    ok('Faculty obtains signed upload params for confidential file', signConfidential.status === 200 && Boolean(signConfidential.json?.signature));
    ok('Confidential file uses authenticated deliveryType', signConfidential.json?.deliveryType === 'authenticated');
    ok('API secret is never returned in signed payload', !JSON.stringify(signConfidential.json).includes('api_secret') && !signConfidential.json?.apiSecret);

    const signPublic = await call('POST', '/files/sign', T.faculty, {
      targetType: 'activity',
      activityId: actId,
      docType: 'Photographs',
      fileName: 'event.png',
      mimeType: 'image/png',
      sizeBytes: 4096
    });
    ok('Non-confidential photo uses image resourceType & upload deliveryType',
      signPublic.status === 200 && signPublic.json?.resourceType === 'image' && signPublic.json?.deliveryType === 'upload');

    const signForbiddenRole = await call('POST', '/files/sign', T.hod, {
      targetType: 'activity', activityId: actId, docType: 'Activity Report',
      fileName: 'r.pdf', mimeType: 'application/pdf', sizeBytes: 1024
    });
    ok('HOD cannot request upload signature (403)', signForbiddenRole.status === 403);

    const signOtherFaculty = await call('POST', '/files/sign', T.otherFaculty, {
      targetType: 'activity', activityId: actId, docType: 'Activity Report',
      fileName: 'r.pdf', mimeType: 'application/pdf', sizeBytes: 1024
    });
    ok('Other faculty cannot sign upload for someone else\'s activity (403)', signOtherFaculty.status === 403);

    const signOversize = await call('POST', '/files/sign', T.faculty, {
      targetType: 'activity', activityId: actId, docType: 'Activity Report',
      fileName: 'huge.pdf', mimeType: 'application/pdf', sizeBytes: 11 * 1024 * 1024
    });
    ok('Server rejects files > 10 MB (400)', signOversize.status === 400);

    const signBadType = await call('POST', '/files/sign', T.faculty, {
      targetType: 'activity', activityId: actId, docType: 'Activity Report',
      fileName: 'evil.exe', mimeType: 'application/x-msdownload', sizeBytes: 1024
    });
    ok('Server rejects disallowed file type (400)', signBadType.status === 400);

    console.log('\n3. Upload PDF, PNG, DOCX, XLSX + full DB metadata check');
    const upPdf = await call('POST', `/activities/${actId}/documents`, T.faculty, {
      docType: 'Activity Report', fileName: 'report.pdf', mimeType: 'application/pdf', data: PDF_B64
    });
    const dPdf = upPdf.json?.document;
    ok('Upload PDF succeeds (201)', upPdf.status === 201);
    ok('Saves secureUrl, publicId, resourceType, fileName, sizeBytes, uploadedById, uploaderRole, category, uploadedAt',
      Boolean(dPdf?.secureUrl?.startsWith('https://res.cloudinary.com/')) &&
      Boolean(dPdf?.publicId) &&
      dPdf?.resourceType === 'raw' &&
      dPdf?.deliveryType === 'authenticated' &&
      dPdf?.fileName === 'report.pdf' &&
      dPdf?.sizeBytes > 0 &&
      Boolean(dPdf?.uploadedById) &&
      dPdf?.uploaderRole === 'Faculty' &&
      dPdf?.category === 'Activity Report' &&
      Boolean(dPdf?.uploadedAt)
    );

    const upDocx = await call('POST', `/activities/${actId}/documents`, T.faculty, {
      docType: 'Activity Report',
      fileName: 'report-v2.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      data: DOCX_B64
    });
    ok('Replacing single-file Activity Report with DOCX succeeds', upDocx.status === 201 && upDocx.json?.document?.fileName === 'report-v2.docx');
    ok('Replaced PDF asset was deleted from Cloudinary', cloudinaryStorage._getMockDeletedPublicIds().includes(dPdf.publicId));

    const upXlsx = await call('POST', `/activities/${actId}/documents`, T.faculty, {
      docType: 'Attendance Sheet',
      fileName: 'attendance.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      data: XLSX_B64
    });
    ok('Upload XLSX Attendance Sheet succeeds', upXlsx.status === 201 && upXlsx.json?.document?.deliveryType === 'authenticated');

    const upPng = await call('POST', `/activities/${actId}/documents`, T.faculty, {
      docType: 'Photographs', fileName: 'photo.png', mimeType: 'image/png', data: PNG_B64
    });
    ok('Upload PNG Photograph succeeds', upPng.status === 201 && upPng.json?.document?.resourceType === 'image');

    const upSpoof = await call('POST', `/activities/${actId}/documents`, T.faculty, {
      docType: 'Photographs', fileName: 'fake.png', mimeType: 'image/png',
      data: Buffer.from('definitely not a png image').toString('base64')
    });
    ok('Rejects spoofed file bytes (400)', upSpoof.status === 400);

    console.log('\n4. DB failure -> automatic Cloudinary rollback deletion');
    const deletedBefore = cloudinaryStorage._getMockDeletedPublicIds().length;
    const origCreate = ActivityDocument.create.bind(ActivityDocument);
    ActivityDocument.create = async () => { throw new Error('Simulated DB write failure'); };
    const failUpload = await call('POST', `/activities/${actId}/documents`, T.faculty, {
      docType: 'Feedback Report', fileName: 'feedback.pdf', mimeType: 'application/pdf', data: PDF_B64
    });
    ActivityDocument.create = origCreate;
    const deletedAfter = cloudinaryStorage._getMockDeletedPublicIds().length;
    ok('Simulated DB error returns 500', failUpload.status === 500);
    ok('Uploaded Cloudinary file is automatically deleted on DB failure', deletedAfter === deletedBefore + 1);

    console.log('\n5. Role-based access control on view/download/delete');
    const docId = upXlsx.json.document.id;
    const ownerDl = await fetch(`${API}/activities/${actId}/documents/${docId}/download`, {
      headers: { Authorization: `Bearer ${T.faculty}` }
    });
    ok('Owner faculty can download confidential file (200)', ownerDl.status === 200 && (await ownerDl.arrayBuffer()).byteLength > 0);

    const accessUrlRes = await call('GET', `/activities/${actId}/documents/${docId}/access-url`, T.faculty);
    ok('Authenticated access-url endpoint returns signed expiring URL',
      accessUrlRes.status === 200 && /auth_sig=/.test(accessUrlRes.json?.url || '') && /expires_at=/.test(accessUrlRes.json?.url || ''));

    const hodDraftDl = await fetch(`${API}/activities/${actId}/documents/${docId}/download`, {
      headers: { Authorization: `Bearer ${T.hod}` }
    });
    ok('HOD cannot view private draft document (403)', hodDraftDl.status === 403);

    const otherFacDl = await fetch(`${API}/activities/${actId}/documents/${docId}/download`, {
      headers: { Authorization: `Bearer ${T.otherFaculty}` }
    });
    ok('Other faculty cannot view document (403)', otherFacDl.status === 403);

    const noAuthDl = await fetch(`${API}/activities/${actId}/documents/${docId}/download`);
    ok('Unauthenticated download blocked (401)', noAuthDl.status === 401);

    const otherFacDel = await call('DELETE', `/activities/${actId}/documents/${docId}`, T.otherFaculty);
    ok('Other faculty cannot delete document (403)', otherFacDel.status === 403);

    const ownerDel = await call('DELETE', `/activities/${actId}/documents/${docId}`, T.faculty);
    ok('Owner faculty can delete document (200)', ownerDel.status === 200);
    ok('Deleted document was removed from Cloudinary', cloudinaryStorage._getMockDeletedPublicIds().includes(upXlsx.json.document.publicId));

    // Cleanup draft activity
    const delAct = await call('DELETE', `/activities/${actId}`, T.faculty);
    ok('Deleting draft activity cleans up remaining Cloudinary docs (200)', delAct.status === 200);

    console.log(`\nCloudinary Storage Tests: ${passed} passed, ${failed} failed`);
    process.exitCode = failed ? 1 : 0;
  } finally {
    server.close();
    await sequelize.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(2);
});
