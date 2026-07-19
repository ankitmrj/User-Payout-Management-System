const { generateId, nowIso, toMoney } = require('./utils');

class InMemoryRepository {
  constructor() {
    this.users = new Map();      // userId -> wallet
    this.sales = new Map();      // saleId -> sale
    this.withdrawals = new Map();// withdrawalId -> withdrawal
  }

  ensureUser(userId) {
    if (!this.users.has(userId)) {
      this.users.set(userId, {
        userId,
        availableBalance: 0,
        lockedBalance: 0,
        lastSuccessfulWithdrawalAt: null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      });
    }
    return this.users.get(userId);
  }

  createSale({ userId, brand, earning }) {
    if (!userId) throw new Error('userId is required');
    if (!brand) throw new Error('brand is required');
    const amount = toMoney(earning);
    if (amount <= 0) throw new Error('earning must be greater than 0');

    this.ensureUser(userId);

    const sale = {
      id: generateId('sale_'),
      userId,
      brand,
      earning: amount,
      status: 'pending',
      advanceStatus: 'none',     // none | processing | paid
      advancePaidAmount: 0,
      advancePaidAt: null,
      reconciledAt: null,
      finalAdjustment: 0,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };

    this.sales.set(sale.id, sale);
    return sale;
  }

  getSale(saleId) {
    return this.sales.get(saleId) || null;
  }

  listPendingAdvanceEligibleSales() {
    return [...this.sales.values()].filter(
      (sale) => sale.status === 'pending' && sale.advanceStatus === 'none'
    );
  }

  updateSale(saleId, patch) {
    const sale = this.getSale(saleId);
    if (!sale) throw new Error('Sale not found');
    Object.assign(sale, patch, { updatedAt: nowIso() });
    return sale;
  }

  getUserWallet(userId) {
    return this.ensureUser(userId);
  }

  createWithdrawal({ userId, amount }) {
    const wallet = this.ensureUser(userId);
    const amt = toMoney(amount);
    if (amt <= 0) throw new Error('amount must be greater than 0');
    if (wallet.availableBalance < amt) throw new Error('Insufficient available balance');

    const withdrawal = {
      id: generateId('wd_'),
      userId,
      amount: amt,
      status: 'pending', // pending | success | failed | cancelled | rejected
      createdAt: nowIso(),
      updatedAt: nowIso(),
      processedAt: null,
    };

    wallet.availableBalance = toMoney(wallet.availableBalance - amt);
    wallet.lockedBalance = toMoney(wallet.lockedBalance + amt);
    wallet.updatedAt = nowIso();

    this.withdrawals.set(withdrawal.id, withdrawal);
    return withdrawal;
  }

  getWithdrawal(withdrawalId) {
    return this.withdrawals.get(withdrawalId) || null;
  }
}

module.exports = { InMemoryRepository };
