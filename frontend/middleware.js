// Optional site-wide password gate for Vercel preview deployments.
// Configure SITE_GATE_PASSWORD in Vercel Environment Variables to enable.
// Leave SITE_GATE_PASSWORD unset to open the site normally.

const PASSWORD = process.env.SITE_GATE_PASSWORD || '';
const COOKIE = 'site_gate';
const DAYS = 7; // how long a browser stays unlocked

export default async function middleware(request) {
  if (!PASSWORD) return; // Gate disabled unless SITE_GATE_PASSWORD is configured
  const token = await sha256('gate:' + PASSWORD);

  const cookies = (request.headers.get('cookie') || '').split(/;\s*/);
  if (cookies.includes(`${COOKIE}=${token}`)) return; // unlocked: serve the site

  let wrong = false;
  if (request.method === 'POST') {
    const form = new URLSearchParams(await request.text());
    if (form.get('password') === PASSWORD) {
      const url = new URL(request.url);
      return new Response(null, {
        status: 303,
        headers: {
          Location: '/' + url.pathname.replace(/^\/+/, '') + url.search,
          'Set-Cookie': `${COOKIE}=${token}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }
    wrong = true;
  }

  return new Response(page(wrong), {
    status: 401,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function sha256(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

function page(wrong) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Authentication Required</title>
<style>
  :root { --bg:#fafafa; --card:#fff; --text:#171717; --muted:#666; --line:#eaeaea; --btn:#171717; --btntext:#fff; --error:#e5484d; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#000; --card:#0a0a0a; --text:#ededed; --muted:#a1a1a1; --line:#2e2e2e; --btn:#ededed; --btntext:#0a0a0a; --error:#ff6166; }
  }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px;
    background:var(--bg); color:var(--text); font-family:Geist,Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; }
  main { width:100%; max-width:400px; background:var(--card); border:1px solid var(--line); border-radius:12px; overflow:hidden; }
  .top { padding:32px 32px 24px; text-align:center; }
  h1 { font-size:20px; font-weight:600; letter-spacing:-0.02em; margin:16px 0 8px; }
  p { font-size:14px; line-height:1.5; color:var(--muted); }
  form { padding:0 32px 32px; }
  input, button { width:100%; height:40px; border-radius:6px; font:inherit; font-size:14px; }
  input { padding:0 12px; background:var(--card); color:var(--text); border:1px solid var(--line); }
  input:focus { outline:2px solid var(--text); outline-offset:1px; }
  button { margin-top:12px; border:0; background:var(--btn); color:var(--btntext); font-weight:500; cursor:pointer; }
  button:hover { opacity:.85; }
  .error { color:var(--error); font-size:13px; margin-top:8px; }
</style>
</head>
<body>
<main>
  <div class="top">
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
    <h1>Authentication Required</h1>
    <p>This site is password protected. Enter the password to continue.</p>
  </div>
  <form method="POST">
    <input type="password" name="password" placeholder="Password" aria-label="Password" required autofocus>
    ${wrong ? '<div class="error" role="alert">Incorrect password. Try again.</div>' : ''}
    <button type="submit">Continue</button>
  </form>
</main>
</body>
</html>`;
}
