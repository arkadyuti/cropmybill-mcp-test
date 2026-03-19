const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
const { z } = require('zod');

function createMcpServer() {
  const server = new McpServer({
    name: 'CropMyBill',
    version: '1.0.0',
  });

  server.tool(
    'health_check',
    'Check if the CropMyBill service is running',
    {},
    async () => ({
      content: [{ type: 'text', text: JSON.stringify({ status: 'ok', service: 'CropMyBill' }) }],
    })
  );

  server.tool(
    'about_cropmybill',
    'Get information about CropMyBill — what it is, how it works, and what it offers',
    {},
    async () => ({
      content: [{
        type: 'text',
        text: [
          'CropMyBill is a smart bill-cropping service that helps users extract and isolate specific sections from their bills, invoices, and receipts.',
          '',
          'Key features:',
          '- Upload any bill, invoice, or receipt image',
          '- Automatically detect and crop relevant sections (totals, line items, tax breakdowns, payment info)',
          '- Export cropped sections as clean, shareable images',
          '- Supports PDF and common image formats (PNG, JPG, WEBP)',
          '',
          'Website: https://cropmybill.com',
        ].join('\n'),
      }],
    })
  );

  return server;
}

// Per-session transport map for stateful sessions
const transports = {};

async function handleMcpPost(req, res) {
  const sessionId = req.headers['mcp-session-id'];

  // Reuse existing transport for the session
  if (sessionId && transports[sessionId]) {
    const transport = transports[sessionId];
    await transport.handleRequest(req, res, req.body);
    return;
  }

  // New session — create server + transport
  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => crypto.randomUUID(),
    onsessioninitialized: (sid) => {
      transports[sid] = transport;
    },
  });

  transport.onclose = () => {
    const sid = transport.sessionId;
    if (sid && transports[sid]) {
      delete transports[sid];
    }
  };

  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}

async function handleMcpGet(req, res) {
  const sessionId = req.headers['mcp-session-id'];
  if (!sessionId || !transports[sessionId]) {
    res.status(400).json({ error: 'No valid session. Send an initialize request first via POST.' });
    return;
  }
  const transport = transports[sessionId];
  await transport.handleRequest(req, res);
}

async function handleMcpDelete(req, res) {
  const sessionId = req.headers['mcp-session-id'];
  if (!sessionId || !transports[sessionId]) {
    res.status(400).json({ error: 'No valid session.' });
    return;
  }
  const transport = transports[sessionId];
  await transport.handleRequest(req, res);
}

module.exports = { handleMcpPost, handleMcpGet, handleMcpDelete };
