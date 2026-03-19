require('dotenv').config();
const express = require('express');
const path = require('path');
const { mcpAuthRouter, getOAuthProtectedResourceMetadataUrl } = require('@modelcontextprotocol/sdk/server/auth/router.js');
const { requireBearerAuth } = require('@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js');
const { provider } = require('./oauth/provider.js');
const apiRoutes = require('./routes/api');
const { handleMcpPost, handleMcpGet, handleMcpDelete } = require('./mcp');

const app = express();
const PORT = process.env.PORT || 3000;

const ISSUER_URL = new URL(process.env.ISSUER_URL || 'https://cropmybill.com');
const MCP_SERVER_URL = new URL(process.env.MCP_SERVER_URL || 'https://cropmybill.com/mcp');

// Log all incoming requests
app.use((req, res, next) => {
  console.log('[http] %s %s', req.method, req.url);
  next();
});

app.use(express.json());

// Extract credentials from authorize form POST into res.locals
// before mcpAuthRouter handles the request
app.use('/authorize', express.urlencoded({ extended: false }), (req, res, next) => {
  if (req.method === 'POST' && req.body) {
    console.log('[authorize-middleware] extracting credentials from POST body');
    res.locals.username = req.body.username;
    res.locals.password = req.body.password;
    res.locals.decision = req.body.decision;
  }
  next();
});

// OAuth 2.1 auth routes: /.well-known/*, /authorize, /token, /register, /revoke
app.use(mcpAuthRouter({
  provider,
  issuerUrl: ISSUER_URL,
  resourceServerUrl: MCP_SERVER_URL,
  scopesSupported: ['mcp:tools'],
  resourceName: 'CropMyBill MCP Server',
}));

app.use('/api', apiRoutes);

// MCP endpoint — protected with Bearer auth
const bearerAuth = requireBearerAuth({
  verifier: provider,
  resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(MCP_SERVER_URL),
});

app.post('/mcp', bearerAuth, (req, res, next) => {
  console.log('[mcp] POST authenticated client=%s', req.auth?.clientId);
  next();
}, handleMcpPost);

app.get('/mcp', bearerAuth, (req, res, next) => {
  console.log('[mcp] GET authenticated client=%s', req.auth?.clientId);
  next();
}, handleMcpGet);

app.delete('/mcp', bearerAuth, (req, res, next) => {
  console.log('[mcp] DELETE authenticated client=%s', req.auth?.clientId);
  next();
}, handleMcpDelete);

app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`CropMyBill running on http://localhost:${PORT}`);
  console.log(`MCP endpoint available at http://localhost:${PORT}/mcp (OAuth protected)`);
});
