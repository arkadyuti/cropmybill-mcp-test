function renderAuthorizePage(client, params, error) {
  const clientName = client.client_name || client.client_id;
  const scopes = (params.scopes || []).join(' ') || 'mcp:tools';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Authorize - CropMyBill</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f5; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
    .card { background: #fff; border-radius: 12px; box-shadow: 0 2px 12px rgba(0,0,0,0.1); padding: 2rem; max-width: 420px; width: 100%; }
    h1 { font-size: 1.4rem; margin-bottom: 0.5rem; }
    .client-name { color: #2563eb; font-weight: 600; }
    .scopes { background: #f0f4ff; border-radius: 6px; padding: 0.75rem 1rem; margin: 1rem 0; font-size: 0.9rem; color: #374151; }
    .scopes strong { display: block; margin-bottom: 0.25rem; }
    label { display: block; font-size: 0.85rem; font-weight: 500; margin-bottom: 0.25rem; color: #374151; }
    input[type="text"], input[type="password"] { width: 100%; padding: 0.6rem 0.75rem; border: 1px solid #d1d5db; border-radius: 6px; font-size: 0.95rem; margin-bottom: 0.75rem; }
    .buttons { display: flex; gap: 0.75rem; margin-top: 1rem; }
    button { flex: 1; padding: 0.65rem; border: none; border-radius: 6px; font-size: 0.95rem; font-weight: 500; cursor: pointer; }
    .approve { background: #2563eb; color: #fff; }
    .approve:hover { background: #1d4ed8; }
    .deny { background: #e5e7eb; color: #374151; }
    .deny:hover { background: #d1d5db; }
    .error { background: #fef2f2; color: #dc2626; border-radius: 6px; padding: 0.75rem 1rem; margin-bottom: 1rem; font-size: 0.9rem; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Authorize <span class="client-name">${escapeHtml(clientName)}</span></h1>
    <div class="scopes">
      <strong>Requested access:</strong>
      ${escapeHtml(scopes)}
    </div>
    ${error ? `<div class="error">${escapeHtml(error)}</div>` : ''}
    <form method="POST" action="/authorize">
      <label for="username">Username</label>
      <input type="text" id="username" name="username" required autocomplete="username">
      <label for="password">Password</label>
      <input type="password" id="password" name="password" required autocomplete="current-password">
      <input type="hidden" name="client_id" value="${escapeAttr(params.clientId || client.client_id)}">
      <input type="hidden" name="redirect_uri" value="${escapeAttr(params.redirectUri)}">
      <input type="hidden" name="response_type" value="code">
      <input type="hidden" name="code_challenge" value="${escapeAttr(params.codeChallenge)}">
      <input type="hidden" name="code_challenge_method" value="S256">
      <input type="hidden" name="scope" value="${escapeAttr((params.scopes || []).join(' '))}">
      ${params.state ? `<input type="hidden" name="state" value="${escapeAttr(params.state)}">` : ''}
      ${params.resource ? `<input type="hidden" name="resource" value="${escapeAttr(params.resource.toString())}">` : ''}
      <div class="buttons">
        <button type="submit" name="decision" value="deny" class="deny">Deny</button>
        <button type="submit" name="decision" value="approve" class="approve">Approve</button>
      </div>
    </form>
  </div>
</body>
</html>`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return escapeHtml(str || '');
}

module.exports = { renderAuthorizePage };
