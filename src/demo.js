const { InMemoryRepository } = require('./repository');
const { PayoutService } = require('./payoutService');

function print(title, data) {
  console.log(`\n=== ${title} ===`);
  console.log(JSON.stringify(data, null, 2));
}

function main() {
  const repo = new InMemoryRepository();
  const service = new PayoutService(repo);

  const userId = 'john_doe';

  const s1 = service.createSale({ userId, brand: 'brand_1', earning: 40 });
  const s2 = service.createSale({ userId, brand: 'brand_1', earning: 40 });
  const s3 = service.createSale({ userId, brand: 'brand_1', earning: 40 });

  print('Created Sales', [s1, s2, s3]);

  const advance = service.runAdvancePayoutJob();
  print('Advance Payout Job', advance);

  const r1 = service.reconcileSale(s1.id, 'rejected');
  const r2 = service.reconcileSale(s2.id, 'approved');
  const r3 = service.reconcileSale(s3.id, 'approved');

  print('Reconciliation Results', [r1, r2, r3]);

  const summary = service.getUserSummary(userId);
  print('User Summary After Reconciliation', summary);

  const withdrawal = service.requestWithdrawal({ userId, amount: 50 });
  print('Withdrawal Created', withdrawal);

  const failed = service.updateWithdrawalResult(withdrawal.id, 'failed');
  print('Withdrawal Failed and Recovered', failed);

  const summaryAfterRecovery = service.getUserSummary(userId);
  print('Summary After Withdrawal Recovery', summaryAfterRecovery);
}

main();
