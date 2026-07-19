const { InMemoryRepository } = require('./repository');
const { PayoutService } = require('./payoutService');
const { createServer } = require('./httpServer');

const repo = new InMemoryRepository();
const service = new PayoutService(repo);

const server = createServer(service);
const port = process.env.PORT || 3000;

server.listen(port, () => {
  console.log(`User Payout Management System running on http://localhost:${port}`);
  console.log('GET /health');
  console.log('POST /sales');
  console.log('POST /advance-payouts/run');
  console.log('POST /sales/:saleId/reconcile');
  console.log('GET /users/:userId/summary');
  console.log('POST /withdrawals');
  console.log('POST /withdrawals/:withdrawalId/result');
});
