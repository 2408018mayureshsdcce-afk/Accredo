"""Browser journeys with real interaction (file upload, viewer, gated checklist). Same prerequisites as ui_smoke.py."""
import sys, tempfile, os
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:3000'
fails = []
def check(name, cond, extra=''):
    print(('  ✓ ' if cond else '  ✗ ') + name + (f'  {extra}' if (extra and not cond) else ''))
    if not cond: fails.append(name)

def login(b, email, pw):
    ctx = b.new_context(viewport={'width': 1440, 'height': 900}); pg = ctx.new_page()
    pg.goto(BASE + '/login'); pg.fill('input[type=email]', email); pg.fill('input[type=password]', pw)
    pg.click('button[type=submit]'); pg.wait_for_url(lambda u: '/login' not in u); pg.wait_for_load_state('networkidle')
    return ctx, pg

pdf = tempfile.NamedTemporaryFile(suffix='.pdf', delete=False)
pdf.write(b'%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n'); pdf.close()
bad = tempfile.NamedTemporaryFile(suffix='.exe', delete=False); bad.write(b'MZ'); bad.close()

with sync_playwright() as p:
    b = p.chromium.launch()

    print('Faculty: correct and resubmit a KMI')
    ctx, pg = login(b, 's.menon@accredo.edu', 'Faculty@123')
    pg.goto(BASE + '/faculty/kmi'); pg.wait_for_load_state('networkidle')
    pg.get_by_text('ME seminars on research methodology and IPR').click(); pg.wait_for_load_state('networkidle')
    pg.wait_for_selector('text=Attendance sheets are missing')
    check('shows the Sub-Incharge\'s correction request', pg.get_by_text('Attendance sheets are missing').first.is_visible())
    pg.set_input_files('input[type=file]', bad.name)
    check('rejects a .exe in the picker', pg.get_by_text('is not an accepted type').is_visible())
    pg.set_input_files('input[type=file]', pdf.name)
    check('new file is listed before submit', pg.get_by_text(os.path.basename(pdf.name)).is_visible())
    pg.get_by_role('button', name='Resubmit for verification').click()
    pg.wait_for_url('**/faculty/kmi'); pg.wait_for_load_state('networkidle')
    check('lands on the list with a success message', pg.get_by_text('resubmitted for verification').is_visible())
    pg.wait_for_selector('tr:has-text("ME seminars")')
    check('status is now KMI Received', pg.locator('tr', has_text='ME seminars').get_by_text('KMI Received').is_visible())
    pg.screenshot(path='/tmp/shots/flow-faculty-after-resubmit.png')

    print('Faculty: new KMI form validation')
    pg.goto(BASE + '/faculty/responsibilities'); pg.wait_for_load_state('networkidle')
    pg.get_by_role('link', name='Submit KMI data').first.click(); pg.wait_for_load_state('networkidle')
    pg.get_by_role('button', name='Submit to IQAC Sub-Incharge').click()
    check('empty form shows field errors', pg.get_by_text('Give this submission a title.').is_visible() and pg.get_by_text('Attach at least one evidence file.').is_visible())
    ctx.close()

    print('Sub-Incharge: open real evidence, verify')
    ctx, pg = login(b, 'iqac.sub@accredo.edu', 'Faculty@123')
    pg.goto(BASE + '/subincharge/kmis?status=KMI Received'); pg.wait_for_load_state('networkidle')
    pg.locator('tr', has_text='ME seminars').get_by_role('link', name='Detail').click(); pg.wait_for_selector('text=seminar-notices.pdf')
    check('shows both evidence files', pg.get_by_text('seminar-notices.pdf').is_visible() and pg.get_by_text(os.path.basename(pdf.name)).is_visible())
    pg.get_by_title('Preview Document').first.click()
    pg.wait_for_selector('iframe', timeout=6000)
    check('viewer loads the PDF through the API (iframe with blob URL)', (pg.locator('iframe').first.get_attribute('src') or '').startswith('blob:'))
    check('no fabricated verification text', pg.get_by_text('MD5').count() == 0 and pg.get_by_text('Tamper', exact=False).count() == 0)
    pg.screenshot(path='/tmp/shots/flow-sub-viewer.png')
    pg.keyboard.press('Escape')
    pg.screenshot(path='/tmp/shots/flow-sub-kmi-detail.png', full_page=True)
    ctx.close()

    print('Coordinator: gated evaluation checklist')
    ctx, pg = login(b, 'iqac.coord@accredo.edu', 'Faculty@123')
    pg.goto(BASE + '/iqac/metrics'); pg.wait_for_load_state('networkidle')
    pg.wait_for_selector('tr:has-text("Innovation ecosystem")')
    pg.locator('tr', has_text='Innovation ecosystem').get_by_role('button', name='Evaluate').click(); pg.wait_for_selector('text=Accept & Finalize Report')
    accept = pg.get_by_role('button', name='Accept & Finalize Report')
    check('Accept is disabled while the checklist is unticked', accept.is_disabled())
    boxes = pg.get_by_role('checkbox')
    check('checklist starts unticked', boxes.count() == 4 and all(not (boxes.nth(i).get_attribute('aria-checked') == 'true') for i in range(4)))
    for i in range(4): boxes.nth(i).click()
    check('Accept enables once every item is ticked', accept.is_enabled())
    check('evidence for compiled items is clickable', pg.get_by_text('incubation-cell-registration.pdf').first.is_visible())
    pg.get_by_text('incubation-cell-registration.pdf').first.click(); pg.wait_for_selector('iframe', timeout=6000)
    check('Coordinator can open the same real evidence', True)
    pg.screenshot(path='/tmp/shots/flow-coord-metric.png')
    ctx.close()
    b.close()

print(f'\n{len(fails)} failed' if fails else '\nALL FLOWS PASSED')
sys.exit(1 if fails else 0)
