const { nowIso, toMoney, hoursBetween } = require('./utils');

class PayoutService {
  constructor(repo) {
    this.repo = repo;
  }

  createSale(payload) {
    return this.repo.createSale(payload);
  }

  runAdvancePayoutJob() {
    const eligibleSales = this.repo.listPendingAdvanceEligibleSales();
    const processed = [];

    for (const sale of eligibleSales) {
      // Claim the sale for advance payout. In a real system this would be done
      // with a DB transaction / row lock / compare-and-set.
      if (sale.advanceStatus !== 'none') continue;

      const advanceAmount = toMoney(sale.earning * 0.1);
      sale.advanceStatus = 'processing';
      sale.updatedAt = nowIso();

      // Simulate successful transfer. If an external payout provider fails,
      // this branch would set advanceStatus = 'none' or 'failed'.
      sale.advanceStatus = 'paid';
      sale.advancePaidAmount = advanceAmount;
      sale.advancePaidAt = nowIso();
      sale.updatedAt = nowIso();

      const wallet = this.repo.getUserWallet(sale.userId);
      wallet.availableBalance = toMoney(wallet.availableBalance + advanceAmount);
      wallet.updatedAt = nowIso();

      processed.push({
        saleId: sale.id,
        userId: sale.userId,
        advanceAmount,
      });
    }

    return {
      processedCount: processed.length,
      processed,
    };
  }

  reconcileSale(saleId, status) {
    const sale = this.repo.getSale(saleId);
    if (!sale) throw new Error('Sale not found');

    const normalized = String(status || '').toLowerCase();
    if (!['approved', 'rejected'].includes(normalized)) {
      throw new Error('status must be approved or rejected');
    }

    if (sale.reconciledAt) {
      throw new Error('Sale already reconciled');
    }
    if (sale.status !== 'pending') {
      throw new Error('Only pending sales can be reconciled');
    }

    sale.status = normalized;

    const wallet = this.repo.getUserWallet(sale.userId);
    const advancePaid = toMoney(sale.advancePaidAmount || 0);
    let adjustment = 0;

    if (normalized === 'approved') {
      adjustment = toMoney(sale.earning - advancePaid);
    } else if (normalized === 'rejected') {
      adjustment = toMoney(0 - advancePaid);
    }

    sale.finalAdjustment = adjustment;
    sale.reconciledAt = nowIso();
    sale.updatedAt = nowIso();

    wallet.availableBalance = toMoney(wallet.availableBalance + adjustment);
    wallet.updatedAt = nowIso();

    return {
      saleId: sale.id,
      userId: sale.userId,
      status: sale.status,
      earning: sale.earning,
      advancePaid,
      finalAdjustment: adjustment,
    };
  }

  getUserSummary(userId) {
    const wallet = this.repo.getUserWallet(userId);
    const sales = [...this.repo.sales.values()].filter((s) => s.userId === userId);
    const withdrawals = [...this.repo.withdrawals.values()].filter((w) => w.userId === userId);

    const totals = sales.reduce(
      (acc, sale) => {
        acc.totalEarning += sale.earning;
        acc.totalAdvancePaid += sale.advancePaidAmount || 0;
        acc.totalFinalAdjustment += sale.finalAdjustment || 0;
        acc.pendingCount += sale.status === 'pending' ? 1 : 0;
        acc.approvedCount += sale.status === 'approved' ? 1 : 0;
        acc.rejectedCount += sale.status === 'rejected' ? 1 : 0;
        return acc;
      },
      {
        totalEarning: 0,
        totalAdvancePaid: 0,
        totalFinalAdjustment: 0,
        pendingCount: 0,
        approvedCount: 0,
        rejectedCount: 0,
      }
    );

    return {
      userId,
      wallet,
      salesSummary: totals,
      withdrawals,
    };
  }

  requestWithdrawal({ userId, amount }) {
    const wallet = this.repo.getUserWallet(userId);
    const amt = toMoney(amount);
    if (amt <= 0) throw new Error('amount must be greater than 0');
    if (wallet.availableBalance < amt) throw new Error('Insufficient available balance');

    // Practical interpretation: only successful withdrawals are restricted by 24h,
    // so failed/cancelled/rejected payouts can be retried immediately.
    if (wallet.lastSuccessfulWithdrawalAt) {
      const diffHours = hoursBetween(wallet.lastSuccessfulWithdrawalAt, nowIso());
      if (diffHours < 24) {
        throw new Error('Only one successful withdrawal is allowed every 24 hours');
      }
    }

    return this.repo.createWithdrawal({ userId, amount: amt });
  }

  updateWithdrawalResult(withdrawalId, status) {
    const withdrawal = this.repo.getWithdrawal(withdrawalId);
    if (!withdrawal) throw new Error('Withdrawal not found');

    const normalized = String(status || '').toLowerCase();
    if (!['success', 'failed', 'cancelled', 'rejected'].includes(normalized)) {
      throw new Error('Invalid withdrawal status');
    }

    if (withdrawal.status !== 'pending') {
      throw new Error('Withdrawal already processed');
    }

    const wallet = this.repo.getUserWallet(withdrawal.userId);

    // Release lock first
    wallet.lockedBalance = toMoney(wallet.lockedBalance - withdrawal.amount);
    if (wallet.lockedBalance < 0) wallet.lockedBalance = 0;

    if (normalized === 'success') {
      wallet.lastSuccessfulWithdrawalAt = nowIso();
      withdrawal.processedAt = nowIso();
    } else {
      // Recover failed payout back to available balance
      wallet.availableBalance = toMoney(wallet.availableBalance + withdrawal.amount);
      withdrawal.processedAt = nowIso();
    }

    withdrawal.status = normalized;
    withdrawal.updatedAt = nowIso();
    wallet.updatedAt = nowIso();

    return withdrawal;
  }
}

module.exports = { PayoutService };
