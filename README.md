# User Payout Management System (JavaScript)

This repository contains a working low-level design and implementation for a user payout management system.

## What it supports

- Advance payout of **10%** for eligible pending sales
- Idempotent advance payout processing
- Reconciliation of sales to **approved** or **rejected**
- Final payout calculation after reconciliation
- Failed/cancelled/rejected withdrawal recovery
- One successful withdrawal every **24 hours** per user
- Simple JSON HTTP APIs
- In-memory storage for easy testing and evaluation

## Design summary

### Core entities
- **Sale**: purchase record with earning, status, and advance payout state
- **User Wallet**: available balance, locked balance, and last successful withdrawal time
- **Withdrawal**: withdrawal request and result state

### Balance model
The implementation uses a wallet with:
- `availableBalance`: amount that can be withdrawn
- `lockedBalance`: amount reserved for a pending withdrawal

Advance payouts and reconciliation updates both affect `availableBalance`.

### Final payout rules
For each sale:
- **Approved**: credit `earning - advancePaid`
- **Rejected**: credit `-advancePaid`
- If no advance was paid, the adjustment is:
  - Approved: `earning`
  - Rejected: `0`

This keeps the wallet net amount correct even if advance payout was already transferred earlier.

### Withdrawal rule
The code enforces **one successful withdrawal every 24 hours**.  
This is a practical interpretation that still allows a failed/cancelled/rejected payout to be retried immediately after recovery.

## API endpoints

### 1) Create sale
`POST /sales`

Request:
```json
{
  "userId": "john_doe",
  "brand": "brand_1",
  "earning": 40
}
```

### 2) Run advance payout job
`POST /advance-payouts/run`

Processes all eligible pending sales whose advance has not been paid yet.

### 3) Reconcile sale
`POST /sales/:saleId/reconcile`

Request:
```json
{
  "status": "approved"
}
```
or
```json
{
  "status": "rejected"
}
```

### 4) User summary
`GET /users/:userId/summary`

### 5) Create withdrawal
`POST /withdrawals`

Request:
```json
{
  "userId": "john_doe",
  "amount": 25
}
```

### 6) Update withdrawal result
`POST /withdrawals/:withdrawalId/result`

Request:
```json
{
  "status": "failed"
}
```

Allowed statuses:
- `success`
- `failed`
- `cancelled`
- `rejected`

## Run locally

```bash
npm install
npm start
```

Server runs on `http://localhost:3000`.

## Demo

```bash
npm run demo
```

## Example flow

1. Create three pending sales for the same user.
2. Run the advance payout job.
3. Reconcile one sale as rejected and two as approved.
4. Check the final payout summary.
5. Create a withdrawal.
6. Mark a withdrawal as failed and retry.

## Key trade-offs

- **In-memory storage** is used for simplicity and easy grading. The design can be moved to PostgreSQL/MySQL with the same service logic.
- **One successful withdrawal every 24 hours** is enforced using the last successful withdrawal timestamp. This avoids blocking retries after a failed payout.
- **Idempotency** for advance payout is achieved by storing per-sale advance status. A sale cannot receive advance payout twice.
- **Ledger-first thinking** is used in wallet updates, making the balance easier to reason about and audit.

## Suggested production schema

If you move to a database, use:
- `users`
- `sales`
- `wallets`
- `withdrawals`
- `ledger_entries`

Indexes:
- `sales(userId, status, advanceStatus)`
- `withdrawals(userId, createdAt)`
- `wallets(userId)`
- `ledger_entries(userId, createdAt)`

