# Hosted return interface implementation plan

Goal: Create the live Returns ledger and a hosted, private staff interface that sends the existing n8n commands.

Scope authorized by the user's request and hosted-access answer. Existing return semantics remain unchanged.

- [x] Create Returns headers in the shared workbook and append required Order identifier headers without modifying existing rows.
- [x] Verify existing return engine baseline and read-only n8n Sheets access. Baseline: 24 tests pass; Google OAuth reconnection is required.
- [ ] Add native, isolated return/connection workflows using the existing RT engine; keep unrelated external triggers inactive.
- [ ] Build the private hosted Worker portal and a narrow authenticated bridge to local n8n. Do not expose the n8n editor.
- [ ] Test request/receipt/refund payloads, auth, validation, replay identity and uncertain remote responses; inspect desktop/mobile UI.
- [ ] Publish the private portal, configure runtime secrets and invite only the user-specified staff.
- [ ] Verify deployed access and actual webhook transport. Do not report sheet writes as passing while OAuth is disconnected.

Dependencies: staff email allowlist; Google Sheets reconnection. The current local n8n backend must remain running; a future cloud n8n host can replace the bridge without changing the portal form.
