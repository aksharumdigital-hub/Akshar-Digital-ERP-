# Akshar Digital CRM — Firestore Security Specification

## 1. Data Invariants
1. **Owner Isolation (PII & Business Data)**: Every record in `leads`, `salesOrders`, `tasks`, `workflows`, `workflowLogs`, and `messages` MUST carry an immutable `ownerId` matching `request.auth.uid`. Reads (`get`, `list`), updates, and deletes require `request.auth != null`, `request.auth.token.email_verified == true`, and `resource.data.ownerId == request.auth.uid`.
2. **Global Default-Deny**: All unmatched paths deny read and write (`allow read, write: if false`).
3. **Strict Shape & Size Bounds**: Every create and update runs `isValid[Entity](incoming())` enforcing `hasAll`/`hasOnly` keys, exact types, numeric ranges, bounded arrays (`lineItems.size() <= 20`), regex-guarded IDs (`^[a-zA-Z0-9_\-]+$`), and `.size()` limits on every string matching `firebase-blueprint.json`.
4. **Immutable Fields & Temporal Integrity**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Terminal State Locking**: Once a `salesOrder` reaches `cancelled` or `invoiced`, further non-admin updates are blocked. `workflowLogs` are append-only immutable audit logs (no update allowed).
6. **Cross-Entity Integrity**: When creating a `workflowLog`, `exists()` verifies the referenced `workflowId` exists and belongs to the current user (`ownerId == request.auth.uid`).

## 2. Dirty Dozen Attack Payloads
1. Unauthenticated read of `/leads/lead-1` -> DENIED (Master Gate).
2. Unverified email user creating `/leads/lead-1` with `email_verified: false` -> DENIED.
3. Identity spoofing: creating `/leads/lead-1` with `ownerId: "other-uid"` -> DENIED.
4. Cross-tenant list scraping: `list /leads` without `where('ownerId', '==', uid)` -> DENIED.
5. Shadow field injection: creating `/leads/lead-1` with extra field `isAdmin: true` -> DENIED (`hasOnly`).
6. Resource poisoning: creating `/leads/a...1500chars` -> DENIED (`isValidId`).
7. Value poisoning: updating `/leads/lead-1` `expectedRevenue` to `"hacked"` or `-500` -> DENIED (`isValidLead`).
8. Timestamp spoofing: creating `/tasks/t1` with client-supplied past `createdAt` -> DENIED (`== request.time`).
9. Owner reassignment: updating `/salesOrders/so1` to change `ownerId` -> DENIED (`affectedKeys` + immutability).
10. Terminal state bypass: updating an `invoiced` `/salesOrders/so1` back to `draft` -> DENIED.
11. Unbounded array attack: creating `/salesOrders/so1` with 50 line items -> DENIED (`size() <= 20`).
12. Orphaned/forged workflow log: creating `/workflowLogs/wl1` referencing a nonexistent or foreign `workflowId` -> DENIED (`exists` + `get`).
