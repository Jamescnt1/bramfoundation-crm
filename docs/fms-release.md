# Foundation FMS administrator release

Use NEXT_PUBLIC_FMS_LIVE=1 for the production build. Admission requires the current active administrator role. The local CRM fixture runner must unset this variable. The production app never loads fixture responses. Do not expose the live mode on a shared multi-company database. The API requires exactly one company and uses the existing employee identity.

Save FMS changes explicitly. One save appends one company-wide snapshot with database time, employee and next revision. A concurrent save conflicts instead of overwriting. Copy unsaved edits before reloading. The format has a 2 million character request limit and a 3 MB database JSON limit. Plan per-job transactions before high volume. No automatic merging. Only the current revision is shown in the UI.

Internal orders, work orders and invoices do not send, schedule, disburse, collect, post or change QFloors. Existing calendar and CRM production stages remain independent. Review shipment, tax, pricing and accounting outside FMS. Email and signature actions are simulations. Accountant CSV files are review summaries only. Test the complete restore process and establish independent scheduled backups before replacing existing financial records.

Rollback app by promoting the prior known-good Vercel deployment dpl_2SNkR8qEy7xNTsfFrPAyfWvxkvbp or disabling the flag and rebuilding. Keep the FMS revision table intact. If needed, recover a prior snapshot to a separate environment, reconcile downstream steps and approve any correction as a new revision. Never truncate history.
