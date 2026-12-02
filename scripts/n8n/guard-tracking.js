let event;
for (const name of ['Bosta Status Adapter', 'Generic Status Adapter']) {
  try { if ($(name).isExecuted) { event = $(name).first().json; break; } } catch (_) { /* Other carrier branch. */ }
}
if (!event) throw new Error('Missing carrier event.');
const rows = $input.all().map(i => i.json).filter(r => r.Order_ID);
if (!rows.length) throw new Error('Tracking order not found; no customer notification was sent.');
const isReturn = ['returned_to_origin', 'returned_to_business', 'returned_to_stock', 'return_in_transit'].includes(event.status);
const terminal = ['RETURN_REQUESTED', 'RETURNED', 'RETURNED_TO_ORIGIN', 'CANCELED', 'CANCELLED'];
if (!isReturn && rows.some(r => terminal.includes(String(r.Order_Status || '').trim().toUpperCase()) || terminal.includes(String(r.Stage || '').trim().toUpperCase()))) return [];
if (!isReturn && event.status !== 'delivered' && rows.some(r => String(r.Order_Status || '').trim().toUpperCase() === 'DELIVERED')) return [];
return [{ json: event }];
