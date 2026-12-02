# OmniLoop Returns

<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
Staff operating the existing OmniLoop return workflow. The user requested hosted access for staff; individual staff email invitations are pending.

## Product Purpose
Let staff request a customer return or RTO, record physically inspected saleable quantities, and record an externally completed refund through the existing n8n webhook. The Google workbook is the business record.

## Operating Context
The shared workbook now has Returns headers and Order.variant_id/line_item_id headers. Existing orders are preserved. Current n8n is Docker on the owner's Mac. Its Google Sheets credential requires reconnection before live sheet writes work.

## Capabilities and Constraints
Use the existing request/receive/refund command contract. One return per order. No restocking before inspection. No actual payment execution. No webhook key in browser code. Hosted access uses the private Sites gate with an explicit staff allowlist. A hosted portal does not move the owner's n8n server into the cloud.

## Brand Commitments
OmniLoop product name. Staff operations language, clear outcomes and no invented order data.

## Evidence on Hand
The existing OmniLoop workflow export and shared TypeScript return engine pass their 24 baseline tests. A native read-only n8n test confirmed the Google Sheets credential needs reconnection.

## Product Principles
Preserve existing orders and workflows. Keep retries tied to the same return ID. Separate carrier tracking from inspected receipt. Show failures and connection limits honestly.
