# OmniLoop Returns staff portal

Hosted, private staff interface for the existing OmniLoop n8n return workflow. Staff can request customer returns/RTO, record physically inspected saleable quantities, and record an externally completed refund reference. This portal never transfers money.

## Live workbook

Returns tab: https://docs.google.com/spreadsheets/d/1CcKC6Qg_ODVIPQWSkHg_v6XGHcpHycNCbUAYpbFx4w4/edit#gid=464010845

Created on 3 December 2026 with `order_id, return_id, kind, return_status, phase, plan_json, updated_at`. Added `variant_id` and `line_item_id` to the existing Order header row; existing orders were not changed. Historical IDs remain blank until reconciled with Shopify; they are not guessed.

## Architecture

Private hosted Site → authenticated HTTPS return-only bridge → local Docker n8n → Google Sheets. The portal keeps its webhook credential in hosted runtime secrets. The browser never receives it. The bridge exposes only the return command and read-only connection check, not the n8n editor or arbitrary URLs.

Two native n8n workflows are installed: `OmniLoop — Staff Return Operations` and `OmniLoop — Return Connection Check`. They reuse the existing RT state machine without activating unrelated Shopify, courier or notification triggers.

The portal is hosted; n8n still runs on the owner's Mac. The Mac, Docker, the bridge and its HTTPS tunnel must stay running. The current temporary tunnel hostname may change when restarted. For unattended production use, replace RETURNS_BRIDGE_URL with a stable hosted n8n bridge/deployment. Hosting this page does not migrate n8n to the cloud.

## Current integration status

The Google Sheets credential in n8n needs reconnection. The read-only connection check detects this and the interface disables submission instead of reporting a saved return. No live customer return, stock change or payment was made during construction/testing. Staff invitations require the user-provided email allowlist.

## Local files and secrets

Source in this repository: `apps/returns-portal/`.

Hosted portal: https://omniloop-staff-returns.totalbasin1.chatgpt.site (private; invited staff only).

`worker/index.js` is the hosted application. `bridge/server.mjs` is the local scoped relay. `workflows/omniloop-staff-returns-v1.json` is the native workflow export. `scripts/build-n8n.mjs` constructs the isolated workflow from the earlier OmniLoop export and binds the existing Google credential. `work/` is private and excluded from source/shareable artifacts; it holds the generated bridge/webhook key and tunnel log.

Hosted runtime variables: `RETURNS_BRIDGE_URL`, `RETURNS_WEBHOOK_KEY`. Both are server-only secrets. Do not put them in HTML, URLs, source control or screenshots. The Site access policy remains private; only explicitly invited staff should receive access. Use platform access controls rather than sharing a webhook credential with staff.

## Run and verify

```sh
node --test tests/*.test.mjs
node scripts/preview.mjs
node bridge/server.mjs
```

The bridge reads `work/integration.json`; `scripts/build-n8n.mjs` creates it only if absent. The n8n workflow header credential must use the same generated value. Do not rotate one side independently.

For a local UI contract test only, `node scripts/preview.mjs --mock` uses synthetic responses. It never writes the live workbook; those successful visual test states are not real n8n/Sheets integration evidence.

Build/deployment uses `bash scripts/build.sh` and `node scripts/validate-artifact.mjs`. `scripts/check-bridge.mjs` checks authentication, route scope, connection state and a deliberately invalid zero-quantity command through local and HTTPS paths. That command is rejected before sheet writes.

## Interrupted results and concurrency

The local bridge serializes write commands. If n8n fails to confirm a write, the bridge persists a pause at `work/write-pause.json`. Stop stock writers, inspect the n8n execution and the Returns PREPARED/COMMITTED ledger before resuming. Only after resolving the uncertain result should the owner remove that pause file and retry the same command/return ID. Never invent a new ID to bypass a conflicting write.

Other stock writers, independent manual Google Sheets edits and other n8n instances must also be serialized. The Sheets implementation has no multi-row transaction and does not promise exactly-once writes under independent concurrent editing.

## Finish the Google connection

In the local n8n editor, open Credentials → Google Sheets account → reconnect/sign in. Use the account that can edit the workbook and retain the existing credential ID. Then refresh the connection in the portal. A real request/receive/refund lifecycle should first be completed in a dedicated test workbook with reconciled item IDs before live customer operations.

No existing order was marked returned merely to test this interface. Existing ambiguous historical rows still need the reconciliation described in the original OmniLoop `docs/SHEET_COMPATIBILITY.md`.

## Import into another n8n instance

The exported workflows contain credential references, not secret values. Select your own Google Sheets OAuth credential on each Sheets/metadata node and create an HTTP Header Auth credential with header `X-Return-Key`. Configure that same value in the bridge and hosted runtime. The export is inactive; publish the two workflows after checking the workbook IDs. The generator retains the original installation IDs, so review them before importing elsewhere. Never commit the generated `work/n8n-auth-import.json`.

Staff submissions trigger `POST /webhook/returns`; spreadsheet edits do not trigger this flow. `GET /webhook/returns-connection` only checks the connection.
