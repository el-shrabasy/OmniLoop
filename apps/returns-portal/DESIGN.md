# OmniLoop staff return portal design

Mode: Operate. Hosted staff screen, code first. Product truth is in PRODUCT.md.

Taste direction: Framed sheet (commerce draw seed 1023344935). A pale cyan-grey frame and quiet rail hold a white work sheet. IBM Plex Sans, with product identifiers in a monospace face only where useful. Impeccable governs layout: 24px internal spacing, 16px body copy, 14px minimum field labels, 44px touch targets. No decorative motion; operational changes are immediate.

First viewport: OmniLoop identity, three return actions, order/return identity fields, the action's inputs, and an actual command summary. One near-black primary button. No fabricated metrics or order list. An empty ledger is an empty state, not seeded customer activity.

Request: return type, reason, selected SKU quantities and actual return shipping fee. Receive: inspected SKU saleable quantities and physical-receipt acknowledgement. Refund: external payment reference and explicit confirmation that payment already happened outside OmniLoop. Order/return IDs persist across action changes and retries.

Connection status is prominent and refreshable. A confirmed response from n8n is required for success. Network/remote errors preserve the draft and return ID. Source credentials never reach the browser. Desktop has a form/summary split; mobile stacks the summary without horizontal overflow.
