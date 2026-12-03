#!/usr/bin/env node
/**
 * OmniLoop WhatsApp / Evolution API Testing Tool
 *
 * Uses the connected Evolution API instances on AWS EC2 to simulate real
 * customer conversations from the owner's WhatsApp ("Ahmed Hamed" / 201006193690)
 * to the chatbot instance ("AUTO" / 201040253661) and inspect replies.
 *
 * Required env var:
 *   EVOLUTION_API_KEY  - Evolution API key
 * Optional env vars:
 *   EVOLUTION_API_URL  - Default: https://evo.18.212.161.38.sslip.io
 *   SENDER_INSTANCE    - Default: Ahmed Hamed
 *   BOT_INSTANCE       - Default: AUTO
 *   BOT_NUMBER         - Default: 201040253661
 */

const EVO_URL = (process.env.EVOLUTION_API_URL || "https://evo.18.212.161.38.sslip.io").replace(/\/$/, "");
const EVO_KEY = process.env.EVOLUTION_API_KEY;
const SENDER_INSTANCE = process.env.SENDER_INSTANCE || "Ahmed Hamed";
const BOT_INSTANCE = process.env.BOT_INSTANCE || "AUTO";
const BOT_NUMBER = process.env.BOT_NUMBER || "201040253661";

if (!EVO_KEY) {
  console.error("Error: EVOLUTION_API_KEY environment variable is required.");
  process.exit(1);
}

async function evoFetch(path, options = {}) {
  const res = await fetch(`${EVO_URL}${path}`, {
    ...options,
    headers: {
      "apikey": EVO_KEY,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Evolution API ${options.method || "GET"} ${path} -> ${res.status}: ${text}`);
  }
  return text ? JSON.parse(text) : {};
}

function extractText(msg) {
  const m = msg?.message || {};
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.documentMessage?.caption ||
    "[non-text message]"
  );
}

async function cmdStatus() {
  const instances = await evoFetch("/instance/fetchInstances");
  const relevant = instances.filter(i => i.name === SENDER_INSTANCE || i.name === BOT_INSTANCE);
  for (const inst of relevant) {
    const wh = await evoFetch(`/webhook/find/${encodeURIComponent(inst.name)}`).catch(() => null);
    console.log(`\nInstance: ${inst.name}`);
    console.log(`  Status:   ${inst.connectionStatus}`);
    console.log(`  OwnerJID: ${inst.ownerJid}`);
    console.log(`  Profile:  ${inst.profileName}`);
    console.log(`  Webhook:  ${wh?.enabled ? `ENABLED -> ${wh.url}` : "disabled"}`);
  }
}

async function cmdSend(text) {
  const res = await evoFetch(`/message/sendText/${encodeURIComponent(SENDER_INSTANCE)}`, {
    method: "POST",
    body: JSON.stringify({
      number: BOT_NUMBER,
      text,
    }),
  });
  console.log(`Sent from "${SENDER_INSTANCE}" to ${BOT_NUMBER}: "${text}"`);
  console.log(`Message ID: ${res?.key?.id || "unknown"}`);
  return res;
}

async function cmdHistory(limit = 10) {
  const jid = `${BOT_NUMBER}@s.whatsapp.net`;
  const data = await evoFetch(`/chat/findMessages/${encodeURIComponent(SENDER_INSTANCE)}`, {
    method: "POST",
    body: JSON.stringify({
      where: { key: { remoteJid: jid } },
      limit: Number(limit),
    }),
  });
  const records = data?.messages?.records || data?.records || (Array.isArray(data) ? data : []);
  const sorted = [...records].sort((a, b) => Number(a.messageTimestamp || 0) - Number(b.messageTimestamp || 0));
  for (const msg of sorted) {
    const fromMe = msg?.key?.fromMe;
    const who = fromMe ? SENDER_INSTANCE : BOT_INSTANCE;
    const ts = msg.messageTimestamp ? new Date(Number(msg.messageTimestamp) * 1000).toISOString() : "";
    console.log(`[${ts}] ${who}: ${extractText(msg)}`);
  }
  return sorted;
}

async function cmdAsk(text, waitSec = 15) {
  const sendTs = Math.floor(Date.now() / 1000);
  await cmdSend(text);
  console.log(`Waiting up to ${waitSec}s for reply from ${BOT_INSTANCE}...`);

  const jid = `${BOT_NUMBER}@s.whatsapp.net`;
  const deadline = Date.now() + Number(waitSec) * 1000;
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 2000));
    const data = await evoFetch(`/chat/findMessages/${encodeURIComponent(SENDER_INSTANCE)}`, {
      method: "POST",
      body: JSON.stringify({
        where: { key: { remoteJid: jid } },
        limit: 10,
      }),
    });
    const records = data?.messages?.records || data?.records || (Array.isArray(data) ? data : []);
    const replies = records.filter(
      m => !m?.key?.fromMe && Number(m?.messageTimestamp || 0) >= sendTs - 2
    );
    if (replies.length > 0) {
      for (const r of replies) {
        console.log(`\n[${BOT_INSTANCE} Reply]: ${extractText(r)}`);
      }
      return;
    }
  }
  console.log(`\nNo reply received within ${waitSec}s (check n8n executions if expecting an automated response).`);
}

const [, , cmd, ...args] = process.argv;
try {
  if (cmd === "status") {
    await cmdStatus();
  } else if (cmd === "send" && args[0]) {
    await cmdSend(args.join(" "));
  } else if (cmd === "history") {
    await cmdHistory(args[0] || 10);
  } else if (cmd === "ask" && args[0]) {
    const wait = args.length > 1 && /^\d+$/.test(args[args.length - 1]) ? args.pop() : 15;
    await cmdAsk(args.join(" "), wait);
  } else {
    console.log(`Usage:
  node whatsapp-test-tool.mjs status
  node whatsapp-test-tool.mjs history [limit]
  node whatsapp-test-tool.mjs send "<message>"
  node whatsapp-test-tool.mjs ask "<message>" [waitSeconds]`);
  }
} catch (err) {
  console.error("Error:", err.message);
  process.exit(1);
}
