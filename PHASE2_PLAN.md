TindaTrack — Phase 2 Development Plan

Status



Phase 1 is complete and pushed to GitHub.



The phase-2 branch is the starting point for Phase 2 development.

Phase 2 Goal



Add customer management and a proper Utang (credit) system while preserving all existing Phase 1 functionality.

Planned Features

1\. Customers



&#x20;   Customer name



&#x20;   Optional phone number



&#x20;   Optional notes



&#x20;   Store-isolated customer records



&#x20;   Customer search



&#x20;   Customer profile



&#x20;   Customer transaction history



&#x20;   Current balance derived from the ledger



2\. Utang Checkout



&#x20;   Choose CASH or UTANG during checkout



&#x20;   Select an existing customer



&#x20;   Add a new customer when needed



&#x20;   Show explicit confirmation before creating Utang



&#x20;   Display customer name, sale amount, current balance, and new balance



&#x20;   Record the sale and Utang ledger entry atomically



&#x20;   Deduct inventory as part of the same checkout transaction



3\. Utang Ledger



Customer balances will be derived from explicit ledger transactions rather than stored as a mutable balance.



Planned transaction concepts:



&#x20;   UTANG — increases the customer's outstanding balance



&#x20;   PAYMENT — decreases the customer's outstanding balance



&#x20;   INTEREST — increases the customer's outstanding balance



Every transaction should be auditable and linked to the relevant sale or action when applicable.

4\. Payments



&#x20;   Full or partial payments



&#x20;   Prevent payments greater than the current balance



&#x20;   Explicit confirmation



&#x20;   Record every payment as a ledger transaction



&#x20;   Show updated balance after payment



5\. Interest / Increment



Store-level interest settings will initially support:



&#x20;   Percentage or fixed amount



&#x20;   Daily, weekly, or monthly frequency



&#x20;   Grace period



&#x20;   Compounding on/off



&#x20;   Store-level defaults



Interest must be recorded as explicit INTEREST ledger transactions.



Interest calculations should be deterministic and auditable, with duplicate-period protection.



Automatic cron/scheduler infrastructure is not planned for the initial Phase 2 implementation. Interest will use an explicit owner-triggered action first.

6\. Customer Profile



The customer profile will show:



&#x20;   Current outstanding balance



&#x20;   Customer status



&#x20;   Ledger history



&#x20;   Date



&#x20;   Transaction type



&#x20;   Amount



&#x20;   Running balance



7\. Utang Dashboard



Planned dashboard information:



&#x20;   Total outstanding Utang



&#x20;   Number of customers with outstanding balances



&#x20;   Recent Utang



&#x20;   Recent payments



&#x20;   Customer balances



&#x20;   Customers sorted by outstanding balance



Phase 2 Database Direction



A new migration is planned:



supabase/migrations/0002\_phase2\_customers\_utang.sql



Expected new database structures include:



&#x20;   customers



&#x20;   utang\_transactions



&#x20;   interest\_settings



&#x20;   A derived customer-balance view



Existing Phase 1 tables and checkout functionality should remain intact.

Phase 1 Preservation Requirements



Phase 2 must preserve:



&#x20;   Authentication



&#x20;   Store creation and store context



&#x20;   Dashboard



&#x20;   Product management



&#x20;   Inventory



&#x20;   Barcode scanning



&#x20;   Cash POS checkout



&#x20;   Receipt preview



&#x20;   Cash checkout



&#x20;   Transaction history



&#x20;   Existing store-isolation RLS



&#x20;   Existing checkout\_cash\_sale RPC



The existing cash checkout should not be rewritten. Utang checkout should be added alongside it.

Development Rules



&#x20;   Inspect the existing implementation before changing it.



&#x20;   Do not rewrite Phase 1 from scratch.



&#x20;   Keep database changes in a new Phase 2 migration.



&#x20;   Keep RLS enabled.



&#x20;   Preserve store isolation.



&#x20;   Do not expose or commit .env.local or Supabase secrets.



&#x20;   Prefer atomic database operations for financial and inventory changes.



&#x20;   Validate changes with:



&#x20;       npm run typecheck



&#x20;       npm run lint



&#x20;       npm run build



&#x20;   Make changes in small, reviewable stages.



&#x20;   Do not commit or push unrelated changes.



Planned Implementation Stages



&#x20;   Stage A — Database migration, types, and RLS



&#x20;   Stage B — Customer management



&#x20;   Stage C — Utang ledger read services



&#x20;   Stage D — Payment functionality



&#x20;   Stage E — Utang POS checkout



&#x20;   Stage F — Interest settings and accrual



&#x20;   Stage G — Customer profile and ledger UI



&#x20;   Stage H — Utang dashboard



Current Checkpoint



This document records the intended Phase 2 scope before implementation begins.



No Phase 2 application code is implemented by this document.

