const http = require('http');
const url = require('url');
const { sendJson, parseBody } = require('./utils');

function createServer(service) {
  return http.createServer(async (req, res) => {
    try {
      const parsed = url.parse(req.url, true);
      const method = req.method || 'GET';
      const path = parsed.pathname || '/';

      if (method === 'GET' && path === '/health') {
        return sendJson(res, 200, { ok: true });
      }

      if (method === 'POST' && path === '/sales') {
        const body = await parseBody(req);
        const sale = service.createSale(body);
        return sendJson(res, 201, sale);
      }

      if (method === 'POST' && path === '/advance-payouts/run') {
        const result = service.runAdvancePayoutJob();
        return sendJson(res, 200, result);
      }

      const reconcileMatch = path.match(/^\/sales\/([^/]+)\/reconcile$/);
      if (method === 'POST' && reconcileMatch) {
        const saleId = decodeURIComponent(reconcileMatch[1]);
        const body = await parseBody(req);
        const result = service.reconcileSale(saleId, body.status);
        return sendJson(res, 200, result);
      }

      const summaryMatch = path.match(/^\/users\/([^/]+)\/summary$/);
      if (method === 'GET' && summaryMatch) {
        const userId = decodeURIComponent(summaryMatch[1]);
        const result = service.getUserSummary(userId);
        return sendJson(res, 200, result);
      }

      if (method === 'POST' && path === '/withdrawals') {
        const body = await parseBody(req);
        const result = service.requestWithdrawal(body);
        return sendJson(res, 201, result);
      }

      const wdMatch = path.match(/^\/withdrawals\/([^/]+)\/result$/);
      if (method === 'POST' && wdMatch) {
        const withdrawalId = decodeURIComponent(wdMatch[1]);
        const body = await parseBody(req);
        const result = service.updateWithdrawalResult(withdrawalId, body.status);
        return sendJson(res, 200, result);
      }

      sendJson(res, 404, { error: 'Route not found' });
    } catch (error) {
      sendJson(res, 400, { error: error.message || 'Unknown error' });
    }
  });
}

module.exports = { createServer };
