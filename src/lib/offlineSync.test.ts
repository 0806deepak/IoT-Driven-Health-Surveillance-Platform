import test from 'node:test';
import assert from 'node:assert/strict';
import { enqueueOfflineAction, flushOfflineQueue } from './offlineSync';

test('enqueueOfflineAction and flushOfflineQueue preserve failed items and clear succeeded ones', async () => {
  let queue = enqueueOfflineAction([], 'SUBMIT_FEEDBACK', { rating: 5, comment: 'Smooth' });
  queue = enqueueOfflineAction(queue, 'ACK_ALERT', { alertId: 'a1' });
  assert.equal(queue.length, 2);

  const result = await flushOfflineQueue(queue, async (item) => item.type === 'SUBMIT_FEEDBACK');
  assert.equal(result.flushedIds.length, 1);
  assert.equal(result.remaining.length, 1);
  assert.equal(result.remaining[0].type, 'ACK_ALERT');
  assert.equal(result.remaining[0].attempts, 1);
});
