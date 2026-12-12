"""Admin adds a sub-metric through the NAAC Framework modal and sees it nested under its parent."""
import sys
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:3000'
fails = []
def check(n, c):
    print(('  ✓ ' if c else '  ✗ ') + n); (not c) and fails.append(n)

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_context(viewport={'width': 1440, 'height': 1000}).new_page()
    pg.goto(BASE + '/login'); pg.fill('input[type=email]', 'admin@accredo.edu'); pg.fill('input[type=password]', 'Admin@123'); pg.click('button[type=submit]')
    pg.wait_for_url(lambda u: '/login' not in u); token = pg.evaluate("localStorage.getItem('accredo_token')")
    pg.goto(BASE + '/naac-framework'); pg.wait_for_selector('text=Add Criterion'); pg.wait_for_timeout(500)

    pg.get_by_role('button', name='Metric', exact=True).first.click()
    pg.wait_for_selector('#metric-parent')
    opts = pg.locator('#metric-parent option').all_inner_texts()
    check('parent selector offers "None" plus main metrics of that indicator', opts[0].startswith('None') and len(opts) > 1)
    check('parent selector lists only main metrics (no sub-metrics)', not any('(' in o.split(' ')[0] for o in opts[1:]))
    pg.select_option('#metric-parent', index=1)
    parent_no = opts[1].split(' ')[0]
    pg.fill('input[placeholder="1.1.1"]', f'{parent_no}(q)')
    # Metric name is the textarea-less required text input below the number/type/weight row.
    pg.locator('form').filter(has=pg.locator('#metric-parent')).locator('input[type=text]').nth(1).fill('UI test sub-metric')
    pg.get_by_role('button', name='Create Metric').click()
    pg.wait_for_timeout(1200)
    body = pg.inner_text('body')
    check('new sub-metric appears in the framework table', f'{parent_no}(q)' in body)
    check('shown with the nesting arrow', pg.locator('td', has_text=f'{parent_no}(q)').first.inner_text().strip().startswith('↳'))
    pg.screenshot(path='/tmp/shots/admin-submetric.png')

    # clean up through the API
    h = pg.evaluate("""async (t) => { const r = await (await fetch('/api/naac/hierarchy',{headers:{Authorization:'Bearer '+t}})).json();
      const all = (r.criteria||[]).flatMap(c=>c.keyIndicators||[]).flatMap(k=>k.metrics||[]); return all.filter(m=>m.metricNumber.endsWith('(q)')).map(m=>m.id); }""", token)
    for i in h: pg.evaluate("async ([t,i]) => fetch('/api/naac/metrics/'+i,{method:'DELETE',headers:{Authorization:'Bearer '+t}})", [token, i])
    check('test sub-metric cleaned up', len(h) == 1)
    b.close()
print('ALL PASSED' if not fails else f'{len(fails)} failed'); sys.exit(1 if fails else 0)
