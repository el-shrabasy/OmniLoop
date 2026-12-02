// The shared return state machine is injected above this adapter by generate-return-workflow.mjs.
try {
  const cmd = $('RT: Validate Input').first().json;
  const stable = value => JSON.stringify(value, (_, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v);
  const fingerprint = stable({ ...cmd, httpStatus: undefined });
  const rows = $('RT: Read Order').all().map(i => i.json).filter(r => String(r.Order_ID) === cmd.order_id);
  if (!rows.length) throw new ReturnWorkflowError('Order not found.', 404);
  const rowNumbers = rows.map(row => Number(row.row_number));
  if (rowNumbers.some(n => !Number.isSafeInteger(n) || n < 2) || new Set(rowNumbers).size !== rowNumbers.length) throw new ReturnWorkflowError('Order rows need unique row_number values.', 409);
  const seenLines = new Set();
  for (const row of rows) {
    // Old sheet rows lack Shopify line IDs. Identical legacy lines need human reconciliation.
    const key = row.line_item_id ? 'id:' + String(row.line_item_id) : JSON.stringify([
      row.Order_Date || '', row.Product_ID || '', row.variant_id || '',
      row.Product_Name, String(row.Size), row.Color || '', Number(row.Quantity), Number(row.Unit_Price)
    ]);
    if (seenLines.has(key)) throw new ReturnWorkflowError('Duplicate or ambiguous order line; reconcile the source order before returning it.', 409);
    seenLines.add(key);
  }
  const ledgers = $('RT: Read Ledger').all().map(i => i.json).filter(r => String(r.order_id) === cmd.order_id);
  if (ledgers.length > 1) throw new ReturnWorkflowError('Duplicate return ledger rows require reconciliation.', 409);
  const saved = ledgers[0];
  let previous;
  if (saved) {
    if (!['PREPARED', 'COMMITTED'].includes(saved.phase)) throw new ReturnWorkflowError('Unknown ledger phase.', 409);
    try { previous = JSON.parse(saved.plan_json); } catch (_) { throw new ReturnWorkflowError('Invalid return ledger JSON; reconcile before retrying.', 409); }
    if (previous.record.returnId !== cmd.returnId) throw new ReturnWorkflowError('Return ID does not match the existing return.', 409);
  }
  const rawInventory = $input.all().map(i => i.json).filter(r => r.variant_sku);
  const inventory = new Map();
  for (const row of rawInventory) {
    const sku = String(row.variant_sku).trim();
    if (inventory.has(sku)) throw new ReturnWorkflowError('Duplicate inventory SKU: ' + sku, 409);
    const quantity = row.quantity === '' || row.quantity === null ? NaN : Number(row.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 0) throw new ReturnWorkflowError('Invalid inventory quantity: ' + sku, 409);
    inventory.set(sku, { sku, currentStock: quantity, reorderThreshold: Number(row.reorder_point || 0) });
  }
  if (saved?.phase === 'PREPARED') {
    if (previous.fingerprint !== fingerprint) throw new ReturnWorkflowError('Finish the prepared command before submitting a different action.', 409);
    if (stable(previous.orderRows) !== stable(rowNumbers)) throw new ReturnWorkflowError('Order rows moved; reconcile the prepared return.', 409);
    for (const update of previous.inventoryUpdates) {
      const current = inventory.get(update.sku)?.currentStock;
      if (current !== update.previousStock && current !== update.currentStock) throw new ReturnWorkflowError('Inventory changed during interrupted return; reconcile ' + update.sku, 409);
    }
    return [{ json: { httpStatus: 200, plan: previous, replayed: true } }];
  }
  const canonicalStatus = value => {
    const text = String(value || '').trim().toUpperCase().replace(/[ -]/g, '_');
    return ({ SHIPPED: 'DISPATCHED', PICKED_UP: 'IN_TRANSIT', OUT_FOR_DELIVERY: 'IN_TRANSIT', FAILED: 'IN_TRANSIT' })[text] || text;
  };
  const statuses = new Set(rows.map(r => canonicalStatus(r.Order_Status)));
  if (!previous && statuses.size !== 1) throw new ReturnWorkflowError('Order lines have inconsistent statuses.', 409);
  const items = rows.map(row => {
    let matches;
    if (row.variant_id) matches = rawInventory.filter(r => String(r.variant_id) === String(row.variant_id));
    else matches = rawInventory.filter(r => String(r.item_name).trim() === String(row.Product_Name).trim() && String(r.size).trim() === String(row.Size).trim() && (!row.Color || String(r.color).trim() === String(row.Color).trim()));
    if (matches.length !== 1) throw new ReturnWorkflowError('Missing or ambiguous inventory variant for ' + row.Product_Name + ' / ' + row.Size, 409);
    const quantity = Number(row.Quantity);
    const unitPrice = row.Unit_Price === '' || row.Unit_Price == null ? NaN : Number(row.Unit_Price);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || !Number.isFinite(unitPrice) || unitPrice < 0) throw new ReturnWorkflowError('Invalid order quantity or unit price.', 409);
    return { sku: String(matches[0].variant_sku).trim(), title: String(row.Product_Name), quantity, unitPrice, cogsUnit: 0 };
  });
  const order = {
    id: cmd.order_id, orderNumber: cmd.order_id, items,
    status: previous?.orderStatus || [...statuses][0], returnRecord: previous?.record,
    customer: { rtoCount: 0 }, totalRevenue: items.reduce((s, i) => s + i.quantity * i.unitPrice, 0),
    cogsTotal: 0, rtoSunkCost: 0, shippingFee: 0, packagingCost: 0, adSpendAllocated: 0
  };
  let result;
  if (cmd.action === 'request') result = returnWorkflow.request(order, { returnId: cmd.returnId, kind: cmd.kind, reason: cmd.reason, items: cmd.items, returnShippingFee: cmd.returnShippingFee ?? 0 });
  else if (cmd.action === 'receive') result = returnWorkflow.receive(order, inventory, { items: cmd.items });
  else if (cmd.action === 'refund') result = returnWorkflow.confirmRefund(order, cmd.reference);
  else throw new ReturnWorkflowError('Invalid action.');
  const inventoryUpdates = (result.inventoryUpdates || []).map(update => ({ ...update, needs_restock: update.currentStock <= inventory.get(update.sku).reorderThreshold ? 'YES' : 'NO' }));
  const plan = { fingerprint, order_id: cmd.order_id, action: cmd.action, record: result.returnRecord, orderStatus: order.status, inventoryUpdates, orderRows: rowNumbers };
  return [{ json: { httpStatus: 200, plan, replayed: result.replayed } }];
} catch (error) {
  if (!(error instanceof ReturnWorkflowError)) throw error;
  return [{ json: { httpStatus: error.statusCode, error: error.message } }];
}
