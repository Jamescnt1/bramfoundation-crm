# Materials and inventory beta

Run `bash scripts/fms-preview/crm.sh` from the checkout or open the Mac Desktop launcher. Use http://127.0.0.1:39418/materials. The launcher reuses a running practice server. Restart after source changes to refresh the temporary copy.

The script copies CRM source without environment files or deployment config into a temporary directory. Fixture responses replace service reads for the local shell, customers, job and materials pages. The local employee is synthetic. Only use the practice paths. Other screens and server actions are outside this test. The normal CRM uses its existing authentication, administrator role, development environment and opt-in FMS flag.

Keep the same browser tab open. The shell holds estimates and inventory together in memory. Reloading, opening a new tab, or signing out starts a fresh practice session. There is no live posting, vendor transmission, enterprise-wide shared stock or database persistence.

## Reproduce the walkthrough

1. Open Customers → Practice Residence → Main floor renovation → Sales. Add LVP-401 at 1,000 SF. Materials remains empty until approval.
2. Approve and convert. In Materials reserve 250 SF, enter a practice vendor and confirm the 750 SF PO.
3. In Purchase orders enter a vendor reference and ETA. Verify on-hand stays 250. Receive 300 with a unique receipt ID and retry the same ID. Only the first receipt should count.
4. Use the Materials & Inventory sidebar. Verify physical 550, reserved 550, available 0 and incoming 450. Receive 450 under a second ID. Check readiness in Requirements and follow its job link.
5. Open the second job. Its requirements are empty and the same SKU has zero available.

For automated testing run scripts/fms-preview/materials-check.mjs with playwright-core and Chrome installed against the running practice server. This covers the real Next.js navigation with fixture service responses. It does not verify authenticated database access.

## Limits

Catalog SKU and unit must match. Reservations use one practice warehouse. Each shortage produces a separate PO. Receipts reserve directly for that job and receipt IDs are unique per PO. Removed scope frees reservations and flags its orders for manual review. No cost postings, vendor grouping, dye lots, bill matching, installer dispatch or Production synchronization yet. Before shared use, move document and stock changes into tenant-scoped audited transactions with concurrency checks, idempotency and tested restore.
