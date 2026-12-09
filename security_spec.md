# Security Specification & Payload TDD (`security_spec.md`)

## 1. Data Invariants

1. **Strict Owner Isolation**: Every document in `/users/{userId}` and its subcollections (`bankAccounts`, `transactions`, `budgets`, `alerts`) is strictly owned by `userId`. No cross-user read, list, create, update, or delete is ever permitted.
2. **Email Verification Gate**: All authenticated operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate Parent Existence**: Subcollection records (`bankAccounts`, `transactions`, `budgets`, `alerts`) cannot be created unless the parent `/users/{userId}` profile document already exists.
4. **Immutable Ownership & Creation Timestamps**: `userId` and `createdAt` can never change on update. `createdAt == request.time` on create; `updatedAt == request.time` on both create and update.
5. **Bounded Strings, Regex IDs & Numeric Ranges**: All path variables (`userId`, `accountId`, `txId`, `budgetId`, `alertId`) must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` chars. All string fields enforce explicit `size()` limits, enums are explicitly checked, and monetary amounts/thresholds are bounded to valid finite numbers.
6. **Zero Shadow Fields**: `keys().hasAll(...) && keys().hasOnly(...)` on create, and action-branched `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Attack Payloads

1. **Cross-Tenant User Read**: User B attempts `get(/users/userA/transactions/tx1)` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Create**: User A creates `/users/userA/transactions/tx1` with `userId: "userB"` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: User A creates `/users/userA` with an extra field `isAdmin: true` -> `PERMISSION_DENIED`.
4. **Unverified Email Token**: User with `email_verified: false` attempts to write `/users/userA` -> `PERMISSION_DENIED`.
5. **Orphaned Subcollection Write**: User A creates `/users/userA/budgets/b1` before `/users/userA` exists -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: User A creates transaction with backdated `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
7. **Immutable Field Tampering**: User A updates a transaction attempting to change `userId` or `createdAt` -> `PERMISSION_DENIED`.
8. **Resource Exhaustion / 1MB String Poisoning**: User A submits a 500KB `note` or `merchant` string -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: User A attempts to create `/users/userA/transactions/bad$id%20with!chars` -> `PERMISSION_DENIED`.
10. **Negative / Zero Monetary Limit Bypass**: User A creates a `CategoryBudget` with `limitAmount: -500` or `warnAtPct: 200` -> `PERMISSION_DENIED`.
11. **Invalid Date / MonthKey Format**: User A creates a `Transaction` with `date: "not-a-date"` or `monthKey: "2026"` -> `PERMISSION_DENIED`.
12. **Blanket List Query Scraping**: User B runs `list(/users/userA/alerts)` -> `PERMISSION_DENIED`.
