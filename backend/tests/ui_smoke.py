"""
Browser smoke test: signs in as each role through the real login form and opens every screen,
failing on console errors, uncaught exceptions, failed API calls or blank pages.
Needs: backend on :5000 (fresh DB), frontend dev server on :3000, `pip install playwright`.
"""
import json, sys, re
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:3000'
SHOTS = '/tmp/shots'
problems, visited = [], 0

def run_role(p, label, email, password, paths_fn):
    global visited
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page()
    cur = {'path': 'login'}
    def on_console(m):
        # External hosts (Google Fonts) are unreachable in a sandbox; app-origin failures are caught by requestfailed.
        if m.type == 'error' and 'ERR_NAME_NOT_RESOLVED' not in m.text:
            problems.append(f'[{label}] {cur["path"]} console error: {m.text[:200]}')
    def on_page_error(e):
        problems.append(f'[{label}] {cur["path"]} UNCAUGHT: {str(e)[:200]}')
    def on_response(r):
        if '/api/' in r.url and r.status >= 400:
            problems.append(f'[{label}] {cur["path"]} API {r.status} {r.request.method} {r.url.split("/api")[1][:80]}')
    def on_failed(r):
        if '127.0.0.1' in r.url and 'net::ERR_ABORTED' not in (r.failure or ''):
            problems.append(f'[{label}] {cur["path"]} request failed: {r.url[:90]} {r.failure}')
    pg.on('requestfailed', on_failed)
    pg.on('console', on_console); pg.on('pageerror', on_page_error); pg.on('response', on_response)

    pg.goto(BASE + '/login'); pg.fill('input[type=email]', email); pg.fill('input[type=password]', password)
    pg.click('button[type=submit]'); pg.wait_for_url(lambda u: '/login' not in u, timeout=8000)
    pg.wait_for_load_state('networkidle')
    token = pg.evaluate("localStorage.getItem('accredo_token')")
    def api(path):
        return pg.evaluate("""async ([p,t]) => (await (await fetch('/api'+p,{headers:{Authorization:'Bearer '+t}})).json())""", [path, token])

    for name, path in paths_fn(api):
        cur['path'] = path
        pg.goto(BASE + path); pg.wait_for_load_state('networkidle'); pg.wait_for_timeout(350)
        text = pg.inner_text('body').strip()
        visited += 1
        if len(text) < 60 or 'Something went wrong' in text or 'is not defined' in text:
            problems.append(f'[{label}] {path} looks blank/broken: {text[:120]!r}')
        pg.screenshot(path=f'{SHOTS}/{label}-{name}.png', full_page=False)
    ctx.close(); b.close()

def admin(api):
    return [('dashboard','/dashboard'),('users','/users'),('roles','/roles'),('naac','/naac-framework'),('assign','/assign-responsibilities'),('year','/academic-year')]

def faculty(api):
    mine = api('/kmi/mine')['submissions']; needs = next(k for k in mine if k['status']=='Needs Correction')
    meta = api('/kmi/meta')['assignments']
    return [('dashboard','/faculty/dashboard'),('resp','/faculty/responsibilities'),('kmi-list','/faculty/kmi'),
            ('kmi-needs',f'/faculty/kmi/{needs["id"]}'),('kmi-new',f'/faculty/kmi/new?assignment={meta[0]["id"]}'),('notif','/notifications')]

def hod(api):
    return [('dashboard','/hod/dashboard'),('queue','/hod/reviews'),('acts','/hod/activities')]

def sub(api):
    acts = api('/iqac/activities?scope=queue')['activities']; kmis = api('/subincharge/kmis/submissions')['submissions']
    kmi = kmis[0]; main = kmi['metric'].get('parentMetricId') or kmi['metricId']
    out = [('dashboard','/subincharge/dashboard'),('acts','/subincharge/activities'),('kmis','/subincharge/kmis'),
           ('kmi-detail',f'/subincharge/kmis/{kmi["id"]}'),('verify',f'/subincharge/verify-compile?metricId={main}'),
           ('builder','/subincharge/report-builder'),('returned','/subincharge/returned-reports'),('mine','/subincharge/my-reports'),
           ('repo','/subincharge/repository'),('export','/subincharge/export'),('notif','/notifications')]
    if acts: out.insert(2, ('act-review', f'/subincharge/activities/{acts[0]["id"]}'))
    return out

def coord(api):
    q = api('/iqac/activities?scope=queue')['activities']; reps = api('/iqac/metric-reports')['reports']
    out = [('dashboard','/iqac/dashboard'),('acts','/iqac/activities'),('metrics','/iqac/metrics'),('repo','/iqac/repository'),('reports','/iqac/reports'),('notif','/notifications')]
    if q: out.insert(2, ('act-review', f'/iqac/activities/{q[0]["id"]}'))
    sub_r = next((r for r in reps if r['status']=='Returned'), None)
    if sub_r: out.append(('metric-returned', f'/iqac/metrics?reportId={sub_r["id"]}'))
    return out

with sync_playwright() as p:
    run_role(p,'admin','admin@accredo.edu','Admin@123',admin)
    run_role(p,'faculty','s.menon@accredo.edu','Faculty@123',faculty)
    run_role(p,'hod','hod.cse@accredo.edu','Faculty@123',hod)
    run_role(p,'sub','iqac.sub@accredo.edu','Faculty@123',sub)
    run_role(p,'coord','iqac.coord@accredo.edu','Faculty@123',coord)

print(f'{visited} screens visited')
for x in problems: print('  ✗', x)
print('NO PROBLEMS' if not problems else f'{len(problems)} problem(s)')
sys.exit(1 if problems else 0)
