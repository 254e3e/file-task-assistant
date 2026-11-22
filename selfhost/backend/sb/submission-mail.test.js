import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendSubmissionEmail } from './submission-mail.js';

const options = { officialEmail: 'info@captainmarineuae.com', env: {}, logger: { info() {}, error() {} } };
for (const [table, row, content] of [
  ['newsletter_subscribers', { id: 'newsletter', email: 'reader@example.test' }, 'Email: reader@example.test'],
  ['product_reviews', { id: 'review', customer_name: 'Buyer', product_id: 'pump', rating: 5, review_text: 'Works well' }, 'Rating: 5/5'],
  ['return_requests', { id: 'return', customer_name: 'Buyer', order_id: 'order-1', items: [{ id: 'pump', qty: 1 }], reason: 'Wrong size' }, 'Reason: Wrong size'],
]) {
  test(`${table} submission emails the owner with the submitted details`, async () => {
    let message;
    assert.equal(await sendSubmissionEmail(table, row, { ...options, send: async m => { message = m; return true; } }), true);
    assert.equal(message.to, 'info@captainmarineuae.com');
    assert.ok(message.text.includes(content));
  });
}
test('submission SMTP errors do not undo the saved form or expose the password', async () => {
  const errors = [];
  assert.equal(await sendSubmissionEmail('return_requests', { id: 'return' }, { ...options, logger: { info() {}, error: s => errors.push(s) }, send: async () => { throw new Error('private-password'); } }), false);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].includes('private-password'), false);
});