// This endpoint is for authenticated operations, after return eligibility approval.
try {
  const body = $input.first().json.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('A JSON object is required.');
  const fields = {
    request: ['action', 'order_id', 'returnId', 'kind', 'reason', 'items', 'returnShippingFee'],
    receive: ['action', 'order_id', 'returnId', 'items'],
    refund: ['action', 'order_id', 'returnId', 'reference']
  };
  const allowed = fields[body.action];
  if (!allowed || Object.keys(body).some(key => !allowed.includes(key))) throw new Error('Invalid action or unexpected fields.');
  if (typeof body.order_id !== 'string' || !body.order_id.trim() || typeof body.returnId !== 'string' || !body.returnId.trim()) throw new Error('order_id and returnId are required strings.');
  if (body.order_id.length > 128 || body.returnId.length > 128) throw new Error('Identifiers are too long.');
  if (body.action !== 'refund' && (!Array.isArray(body.items) || !body.items.length || body.items.length > 100)) throw new Error('Between 1 and 100 return items are required.');
  if (body.action !== 'refund') {
    const qtyKey = body.action === 'request' ? 'quantity' : 'restockQuantity';
    for (const item of body.items) {
      if (!item || typeof item.sku !== 'string' || !item.sku.trim() || Object.keys(item).some(k => !['sku', qtyKey].includes(k)) || !Number.isSafeInteger(item[qtyKey]) || item[qtyKey] < (body.action === 'request' ? 1 : 0)) throw new Error('Invalid SKU or quantity.');
    }
  }
  if (body.action === 'request' && (!['RTO', 'CUSTOMER_RETURN'].includes(body.kind) || typeof body.reason !== 'string' || !body.reason.trim() || body.reason.length > 2000 || (body.returnShippingFee !== undefined && (typeof body.returnShippingFee !== 'number' || !Number.isFinite(body.returnShippingFee) || body.returnShippingFee < 0)))) throw new Error('Invalid return kind, reason or fee.');
  if (body.action === 'refund' && (typeof body.reference !== 'string' || !body.reference.trim() || body.reference.length > 256)) throw new Error('A refund confirmation reference is required.');
  return [{ json: { ...body, order_id: body.order_id.trim(), returnId: body.returnId.trim(), httpStatus: 200 } }];
} catch (error) {
  return [{ json: { httpStatus: 400, error: error.message } }];
}
