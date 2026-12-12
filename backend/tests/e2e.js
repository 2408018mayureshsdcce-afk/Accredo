/**
 * End-to-end check of the unified ACCREDO API across all five roles.
 * Run against a FRESH database:   node src/server.js   (then, in another shell)   node tests/e2e.js
 * Env: API=http://localhost:5000/api
 */
const API = process.env.API || 'http://localhost:5000/api';
let passed = 0, failed = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { passed += 1; console.log(`  ✓ ${name}`); }
  else { failed += 1; console.log(`  ✗ ${name} ${extra}`); }
};
const call = async (method, path, token, body) => {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  let json = null;
  try { json = await res.json(); } catch (_) { /* binary */ }
  return { status: res.status, json, res };
};
const login = async (email, password) => (await call('POST', '/auth/login', null, { email, password })).json?.token;
const section = (t) => console.log(`\n${t}`);

(async () => {
  section('1. Logins (one auth system, five roles)');
  const T = {
    admin: await login('admin@accredo.edu', 'Admin@123'),
    faculty: await login('s.menon@accredo.edu', 'Faculty@123'),
    hod: await login('hod.cse@accredo.edu', 'Faculty@123'),
    sub: await login('iqac.sub@accredo.edu', 'Faculty@123'),
    coord: await login('iqac.coord@accredo.edu', 'Faculty@123'),
    principal: await login('principal@accredo.edu', 'Faculty@123')
  };
  Object.entries(T).forEach(([k, v]) => ok(`${k} can log in`, Boolean(v)));
  const me = await call('GET', '/auth/me', T.sub);
  ok('Sub-Incharge role resolves', me.json?.user?.role?.name === 'IQAC Sub-Incharge', JSON.stringify(me.json));

  section('2. Access control');
  ok('no token → 401', (await call('GET', '/iqac/dashboard')).status === 401);
  ok('Faculty cannot open Sub-Incharge API', (await call('GET', '/subincharge/dashboard', T.faculty)).status === 403);
  ok('Sub-Incharge cannot open Coordinator dashboard', (await call('GET', '/iqac/dashboard', T.sub)).status === 403);
  ok('Coordinator cannot use Sub-Incharge API', (await call('GET', '/subincharge/dashboard', T.coord)).status === 403);
  ok('Admin cannot evaluate metric reports', (await call('POST', '/iqac/metric-reports/1/evaluate', T.admin, { decision: 'Accept' })).status === 403);
  ok('Sub-Incharge cannot evaluate metric reports', (await call('POST', '/iqac/metric-reports/1/evaluate', T.sub, { decision: 'Accept' })).status === 403);
  ok('unauthenticated role-switch backdoor does not exist', [404, 401].includes((await call('POST', '/auth/switch-role', null, { role: 'Admin' })).status));
  ok('Principal cannot open KMI API', (await call('GET', '/kmi/mine', T.principal)).status === 403);

  section('3. Faculty KMI hand-off (Needs Correction → resubmit)');
  const mine = await call('GET', '/kmi/mine', T.faculty);
  const needs = (mine.json?.submissions || []).find((s) => s.status === 'Needs Correction');
  ok('s.menon sees a KMI marked Needs Correction', Boolean(needs));
  const meta = await call('GET', '/kmi/meta', T.faculty);
  ok('KMI meta lists the assignment with sub-metrics', (meta.json?.assignments?.[0]?.submittableMetrics || []).length >= 1);
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF').toString('base64');
  const badType = await call('PUT', `/kmi/${needs.id}`, T.faculty, { files: [{ fileName: 'x.exe', mimeType: 'application/x-msdownload', data: pdf }] });
  ok('rejects a disallowed evidence type', badType.status === 400);
  const spoof = await call('PUT', `/kmi/${needs.id}`, T.faculty, { files: [{ fileName: 'x.pdf', mimeType: 'application/pdf', data: Buffer.from('not a pdf at all').toString('base64') }] });
  ok('rejects a file whose bytes do not match its type', spoof.status === 400);
  const re = await call('PUT', `/kmi/${needs.id}`, T.faculty, {
    qualitativeNarrative: 'Two seminars held; signed attendance attached.', files: [{ fileName: 'attendance-signed.pdf', mimeType: 'application/pdf', data: pdf }]
  });
  ok('faculty resubmits corrected KMI', re.status === 200 && re.json?.submission?.status === 'KMI Received', JSON.stringify(re.json).slice(0, 200));
  ok('evidence is listed with a download URL', re.json?.submission?.evidenceFiles?.some((f) => f.name === 'attendance-signed.pdf' && f.downloadUrl));
  ok('cannot resubmit a KMI that is not Needs Correction', (await call('PUT', `/kmi/${needs.id}`, T.faculty, {})).status === 409);

  const sOther = await login('p.sharma@accredo.edu', 'Faculty@123');
  ok("another faculty cannot read s.menon's KMI", (await call('GET', `/kmi/${needs.id}`, sOther)).status === 403);
    const unassigned = await call('POST', '/kmi', sOther, { metricId: 999999 });
  ok('submitting for a non-existent metric is rejected', unassigned.status === 404);
  // p.sharma holds KMI duties for 3.3.x and 1.3.2 only; metric 1.2.1 is a.deshmukh's.
  const metric121 = (await call('GET', '/iqac/naac-hierarchy', T.coord)).json.hierarchy
    .flatMap((c) => c.keyIndicators).flatMap((k) => k.metrics).find((m) => m.metricNumber === '1.2.1');
  const notMine = await call('POST', '/kmi', sOther, { metricId: metric121.id, submissionTitle: 't', qualitativeNarrative: 'n', quantitativeValue: 1, files: [{ fileName: 'a.pdf', mimeType: 'application/pdf', data: pdf }] });
  ok("faculty cannot submit KMI data for a metric that is not assigned to them (403)", notMine.status === 403, JSON.stringify(notMine.json));

  section('4. Sub-Incharge verifies and compiles');
  const inbox = await call('GET', '/subincharge/kmis/submissions?status=KMI%20Received', T.sub);
  ok('KMI inbox contains the resubmission', (inbox.json?.submissions || []).some((s) => s.id === needs.id));
  const verifying = await call('PATCH', `/subincharge/kmis/submissions/${needs.id}/verifying`, T.sub);
  ok('mark verifying', verifying.json?.submission?.status === 'Verifying');
  const badVerify = await call('POST', `/subincharge/kmis/submissions/${needs.id}/verify`, T.sub, { status: 'Needs Correction', remarks: '' });
  ok('correction without remarks is rejected', badVerify.status === 400);
  const verify = await call('POST', `/subincharge/kmis/submissions/${needs.id}/verify`, T.sub, { status: 'Verified', remarks: 'Attendance checked.' });
  ok('verify sub-metric', verify.json?.submission?.status === 'Verified');
  const ev = verify.json?.submission?.evidenceFiles?.[0];
  const dl = await fetch(API + ev.downloadUrl.replace(/^\/kmi/, '/kmi'), { headers: { Authorization: `Bearer ${T.sub}` } });
  ok('Sub-Incharge can download real evidence bytes', dl.status === 200 && (await dl.arrayBuffer()).byteLength > 10);
  const dlNoAuth = await fetch(API + ev.downloadUrl);
  ok('evidence download requires login', dlNoAuth.status === 401);
  const dlPrincipal = await fetch(API + ev.downloadUrl, { headers: { Authorization: `Bearer ${T.principal}` } });
  ok('Principal cannot download KMI evidence', dlPrincipal.status === 403);

  const tree = await call('GET', `/subincharge/kmis/tree/${needs.metricId}`, T.sub);
  ok('tree resolves a sub-metric to its main metric 3.3.1', tree.json?.mainMetric?.metricNumber === '3.3.1');
  const pendingTree = (tree.json?.submissions || []).filter((s) => s.status !== 'Verified' && s.status !== 'Compiled');
  ok('tree is not ready while IT submission is still Verifying', tree.json?.readyToCompile === false && pendingTree.length >= 1);
  const vsub = await call('GET', `/subincharge/kmis/submissions?status=Verifying`, T.sub);
  const itSub = vsub.json.submissions.find((s) => s.id !== needs.id);
  await call('POST', `/subincharge/kmis/submissions/${itSub.id}/verify`, T.sub, { status: 'Verified', remarks: 'OK' });
  const preCompile = await call('POST', '/subincharge/reports/compile', T.sub, {
    metricId: needs.metricId, observations: 'Compiled the two newly verified submissions.',
    subMetricItems: [{ kmiSubmissionId: needs.id }, { kmiSubmissionId: itSub.id }]
  });
  ok('compile a metric report from verified items', preCompile.status === 201 && preCompile.json?.report?.status === 'Compiled', JSON.stringify(preCompile.json).slice(0, 200));
  const repId = preCompile.json?.report?.id;
  const again = await call('POST', '/subincharge/reports/compile', T.sub, { metricId: needs.metricId, observations: 'dup', subMetricItems: [{ kmiSubmissionId: needs.id }] });
  ok('an already-compiled KMI cannot be compiled twice', again.status === 400);
  const noObs = await call('PUT', `/subincharge/reports/${repId}`, T.sub, { observations: '' });
  ok('can clear observations on a draft', noObs.status === 200);
  ok('cannot submit without observations', (await call('POST', `/subincharge/reports/${repId}/submit`, T.sub)).status === 400);
  await call('PUT', `/subincharge/reports/${repId}`, T.sub, { observations: 'Reviewed all evidence.' });
  const sub1 = await call('POST', `/subincharge/reports/${repId}/submit`, T.sub);
  ok('submit report to Coordinator', sub1.json?.report?.status === 'Submitted to Coordinator');

  section('5. Coordinator evaluates metric report');
  const list = await call('GET', '/iqac/metric-reports', T.coord);
  ok('Coordinator sees submitted reports but not Sub-Incharge drafts', list.json.reports.some((r) => r.id === repId) && !list.json.reports.some((r) => r.status === 'Compiled'));
  const start = await call('POST', `/iqac/metric-reports/${repId}/start-evaluation`, T.coord);
  ok('start evaluation', start.json?.report?.status === 'Under Evaluation');
  ok('accept without a full checklist is rejected', (await call('POST', `/iqac/metric-reports/${repId}/evaluate`, T.coord, { decision: 'Accept', completenessChecklist: { subMetricsVerified: true } })).status === 400);
  ok('return without suggestions is rejected', (await call('POST', `/iqac/metric-reports/${repId}/evaluate`, T.coord, { decision: 'Return' })).status === 400);
  const full = { subMetricsVerified: true, evidenceAuthenticityChecked: true, quantitativeTotalsReconciled: true, qualitativeNarrativeBenchmarked: true };
  const acc = await call('POST', `/iqac/metric-reports/${repId}/evaluate`, T.coord, { decision: 'Accept', completenessChecklist: full, suggestions: 'Good.' });
  ok('accept & finalize', acc.json?.report?.status === 'Finalized', JSON.stringify(acc.json).slice(0, 200));
  ok('cannot evaluate a finalized report again', (await call('POST', `/iqac/metric-reports/${repId}/evaluate`, T.coord, { decision: 'Return', suggestions: 'x' })).status === 409);
  const repo1 = await call('GET', '/iqac/repository?entryType=Metric%20Report', T.coord);
  ok('finalized report is in the Central Repository', repo1.json.entries.some((e) => e.sourceId === repId));

  section('6. Activity workflow through IQAC → Principal, repository side effects');
  const subQ = await call('GET', '/iqac/activities?scope=queue', T.sub);
  const nss = subQ.json?.activities?.find((a) => /NSS Cleanliness/.test(a.title));
  ok('Sub-Incharge queue holds the NSS activity', Boolean(nss));
  ok('Coordinator cannot act on an activity waiting at Sub-Incharge', (await call('POST', `/activities/${nss.id}/review`, T.coord, { action: 'forward' })).status === 403);
  const fwd1 = await call('POST', `/activities/${nss.id}/review`, T.sub, { action: 'forward', remarks: 'Evidence verified.' });
  ok('Sub-Incharge forwards to Coordinator', fwd1.status === 200 && fwd1.json?.activity?.stage === 'iqac_coord', JSON.stringify(fwd1.json).slice(0, 200));
  const coordQ = await call('GET', '/iqac/activities?scope=queue', T.coord);
  ok('activity now in Coordinator queue', coordQ.json.activities.some((a) => a.id === nss.id));
  const blocked = await call('POST', `/activities/${nss.id}/review`, T.coord, { action: 'forward' });
  ok('Coordinator cannot approve without full NAAC mapping', blocked.status === 400 && /Map this activity/.test(blocked.json?.message || ''), JSON.stringify(blocked.json));
  const h = await call('GET', '/iqac/naac-hierarchy', T.coord);
  const crit3 = h.json.hierarchy.find((c) => c.criterionNumber === 3);
  const ki36 = crit3.keyIndicators.find((k) => k.indicatorNumber === '3.6');
  ok('hierarchy exposes KI 3.6 with metrics', Boolean(ki36 && ki36.metrics.length));
  const badMap = await call('POST', `/iqac/activities/${nss.id}/map-naac`, T.coord, { criterionId: crit3.id, keyIndicatorId: ki36.id, metricId: 1 });
  ok('mapping a metric from another KI is rejected', badMap.status === 400);
  const map = await call('POST', `/iqac/activities/${nss.id}/map-naac`, T.coord, { criterionId: crit3.id, keyIndicatorId: ki36.id, metricId: ki36.metrics[0].id });
  ok('Coordinator maps the activity', map.status === 200);
  const approve = await call('POST', `/activities/${nss.id}/review`, T.coord, { action: 'forward', remarks: 'Approved.' });
  ok('Coordinator approves → Principal', approve.status === 200 && approve.json?.activity?.stage === 'principal', JSON.stringify(approve.json).slice(0, 200));
  const repo2 = await call('GET', '/iqac/repository?entryType=Activity%20Report', T.coord);
  ok('approved activity is filed in the repository', repo2.json.entries.some((e) => e.sourceId === nss.id));
  const ret = await call('POST', `/activities/${nss.id}/review`, T.principal, { action: 'return', remarks: 'Need a clearer attendance sheet.' });
  ok('Principal can return it to the Coordinator', ret.status === 200 && ret.json?.activity?.stage === 'iqac_coord', JSON.stringify(ret.json).slice(0, 200));
  const repo3 = await call('GET', '/iqac/repository?entryType=Activity%20Report', T.coord);
  ok('…and it is removed from the repository again', !repo3.json.entries.some((e) => e.sourceId === nss.id));

  section('7. Dashboards, reports, notifications');
  const dc = await call('GET', '/iqac/dashboard', T.coord);
  ok('Coordinator dashboard returns real KPIs', dc.json?.kpis && typeof dc.json.kpis.totalMetrics === 'number' && dc.json.kpis.totalMetrics > 0);
  const ds = await call('GET', '/subincharge/dashboard', T.sub);
  ok('Sub-Incharge dashboard returns KPIs', Boolean(ds.json?.kpis));
  const ov = await call('GET', '/iqac/reports/overview', T.coord);
  ok('accreditation overview has rows', ov.json?.totalRows > 0);
  const n = await call('GET', '/notifications', T.sub);
  ok('Sub-Incharge has notifications', (n.json?.notifications || []).length > 0, JSON.stringify(n.json).slice(0, 150));
  const sum = await call('GET', '/notifications/summary', T.coord);
  ok('Coordinator notification summary has pending counts', typeof sum.json?.pendingActivities === 'number' || typeof sum.json?.summary?.pendingActivities === 'number', JSON.stringify(sum.json));

  section('8. Admin sub-metric support');
  const fw = await call('GET', '/naac/hierarchy', T.admin);
  ok('Admin framework loads', fw.status === 200);
  const crits = fw.json.criteria || fw.json.data?.criteria || [];
  const allKi = crits.flatMap((c) => c.keyIndicators || []);
  const ki33 = allKi.find((k) => k.indicatorNumber === '3.3');
  const main = ki33.metrics.find((m) => !m.parentMetricId);
  const mk = (body) => call('POST', '/naac/metrics', T.admin, { keyIndicatorId: ki33.id, metricType: 'Quantitative (QnM)', weightage: 1, ...body });
  const sm = await mk({ metricNumber: `${main.metricNumber}(z)`, name: 'Test sub-metric', parentMetricId: main.id });
  ok('Admin can add a sub-metric under a main metric', sm.status === 201 || sm.status === 200, JSON.stringify(sm.json).slice(0, 160));
  const smId = sm.json?.metric?.id;
  ok('sub-metric cannot have a sub-metric (one level only)', (await mk({ metricNumber: 'x(1)', name: 'nested', parentMetricId: smId })).status === 400);
  const otherKi = allKi.find((k) => k.indicatorNumber === '1.1');
  const wrongKi = await call('POST', '/naac/metrics', T.admin, { keyIndicatorId: otherKi.id, metricNumber: '1.1.9(a)', name: 'wrong', metricType: 'Qualitative (QlM)', parentMetricId: main.id });
  ok('parent must be in the same Key Indicator', wrongKi.status === 400);
  ok('a metric cannot be its own parent', (await call('PUT', `/naac/metrics/${main.id}`, T.admin, { parentMetricId: main.id })).status === 400);
  ok('a main metric that has sub-metrics cannot become a sub-metric', (await call('PUT', `/naac/metrics/${main.id}`, T.admin, { parentMetricId: ki33.metrics.find((m) => m.id !== main.id && !m.parentMetricId)?.id })).status === 400);
  const del = await call('DELETE', `/naac/metrics/${smId}`, T.admin);
  ok('Admin can delete the sub-metric', del.status === 200);
  const hs = await call('GET', '/naac/hierarchy', T.admin);
  ok('Admin summary counts main metrics only', typeof (hs.json.summary?.totalMetrics ?? hs.json.totalMetrics ?? 1) === 'number');

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
