'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const orders = require('../lib/orders');

test('CURRENT BEHAVIOUR: order pricing applies HSN GST after allocating coupon discount', () => {
  const items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 },
    { id: 2, name: 'Tea', hsn: '0902', price: 100, qty: 1 }
  ];
  const totals = pricing.computeTotals(items, 'WELCOME');
  assert.equal(totals.subtotal, 200);
  assert.equal(totals.discount, 10);
  assert.deepEqual(totals.lines.map(x => [x.gstPercent, x.taxable, x.tax]), [
    [5, 95, 4.75], [18, 95, 17.1]
  ]);
  assert.equal(totals.tax, 21.85);
  assert.equal(totals.total, 211.85);
});

test('invoice uses the HSN GST slab used to charge the order', () => {
  const order = { items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }] };
  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.tax, 5);
  assert.equal(figures.total, 105);
});

test('invoice applies the same discount and line tax as order pricing', () => {
  const order = {
    coupon: 'WELCOME',
    items: [{ name: 'Item', gstRate: 18, price: 100, qty: 1 }]
  };
  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.discount, 5);
  assert.equal(figures.rows[0].line, 100);
  assert.equal(figures.rows[0].lineTax, 17.1);
  assert.equal(figures.total, 112.1);
});

test('invoice rendering does not flag a total that matches the recorded order', () => {
  const order = {
    id: 7, date: '2026-01-01', status: 'completed', total: 105,
    items: [{ name: 'Rice', hsn: '1006', price: 100, qty: 1 }]
  };
  const html = invoice.render(order);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('CURRENT BEHAVIOUR: add stores supplied totals and item data without recalculation', () => {
  const db = { nextOrderId: 1, orders: [] };
  const source = { hsn: '1006', price: 100, qty: 1 };
  const order = orders.add(db, { items: [source], subtotal: 100, discount: 0, tax: 5, total: 105 });
  assert.equal(order.total, 105);
  assert.equal(order.tax, 5);
  assert.deepEqual(order.items, [source]);
});

test('invoice matches charged order GST and total for HSN items with a coupon', () => {
  const items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 1 },
    { id: 2, name: 'Tea', hsn: '0902', price: 100, qty: 1 }
  ];
  const charged = pricing.computeTotals(items, 'WELCOME');
  const figures = invoice.computeInvoiceFigures({ items, coupon: 'WELCOME' });
  assert.equal(figures.tax, charged.tax);
  assert.equal(figures.total, charged.total);
});
