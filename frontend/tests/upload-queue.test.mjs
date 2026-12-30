import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
after(() => server.close());
const { UploadQueue } = await server.ssrLoadModule('/src/features/files/upload-queue.ts');
const flush = () => new Promise((resolve) => setImmediate(resolve));
const files = (count) => Array.from({ length: count }, (_, index) => ({ file: new File(['data'], `file-${index}.png`, { type: 'image/png' }), name: `file-${index}.png` }));

test('single upload uses real progress and completes only after the response', async () => {
  let resolveRequest;
  let progress;
  let successes = 0;
  const queue = new UploadQueue((_file, _name, report) => { progress = report; return new Promise((resolve) => { resolveRequest = resolve; }); }, () => successes++, () => {});
  queue.activate();
  queue.add(files(1));
  assert.equal(queue.getSnapshot()[0].status, 'uploading');
  assert.equal(queue.getSnapshot()[0].progress, null);
  progress(100);
  assert.equal(queue.getSnapshot()[0].status, 'processing');
  resolveRequest();
  await flush();
  assert.equal(queue.getSnapshot()[0].status, 'completed');
  assert.equal(successes, 1);
  queue.deactivate();
});

test('at most three requests run, failures do not stop the queue, and failed uploads retry independently', async () => {
  const requests = [];
  let active = 0;
  let peak = 0;
  const queue = new UploadQueue((file, _name, _progress, signal) => new Promise((resolve, reject) => {
    active++; peak = Math.max(peak, active);
    const finish = (fn, value) => { active--; fn(value); };
    requests.push({ file, resolve: () => finish(resolve), reject: () => finish(reject, new Error('failure')) });
    signal.addEventListener('abort', () => finish(reject, new Error('aborted')), { once: true });
  }), () => {}, () => {});
  queue.activate();
  queue.add(files(5));
  assert.equal(requests.length, 3);
  assert.equal(queue.getSnapshot().filter((item) => item.status === 'waiting').length, 2);
  requests[0].reject(); await flush();
  assert.equal(requests.length, 4);
  assert.equal(queue.getSnapshot()[0].status, 'failed');
  requests[1].resolve(); await flush();
  assert.equal(requests.length, 5);
  const failedId = queue.getSnapshot()[0].id;
  queue.retry(failedId);
  assert.equal(queue.getSnapshot()[0].status, 'waiting');
  requests[2].resolve(); await flush();
  assert.equal(requests.length, 6);
  assert.equal(peak, 3);
  requests[3].resolve(); requests[4].resolve(); requests[5].resolve(); await flush();
  assert.ok(queue.getSnapshot().every((item) => item.status === 'completed'));
  queue.clearCompleted();
  assert.equal(queue.getSnapshot().length, 0);
  queue.deactivate();
});

test('cancels waiting and active uploads and releases the slot after abort', async () => {
  const started = [];
  const queue = new UploadQueue((file, _name, _progress, signal) => new Promise((_resolve, reject) => {
    started.push(file.name);
    signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  }), () => {}, () => {});
  queue.activate(); queue.add(files(5));
  const items = queue.getSnapshot();
  queue.cancel(items[3].id);
  queue.cancel(items[0].id);
  await flush();
  assert.equal(queue.getSnapshot()[0].status, 'cancelled');
  assert.equal(queue.getSnapshot()[3].status, 'cancelled');
  assert.deepEqual(started, ['file-0.png', 'file-1.png', 'file-2.png', 'file-4.png']);
  queue.deactivate();
});

test('cleanup aborts active uploads and prevents queued files from starting', async () => {
  const signals = [];
  const queue = new UploadQueue((_file, _name, _progress, signal) => new Promise((_resolve, reject) => {
    signals.push(signal);
    signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  }), () => assert.fail('Unexpected success'), () => {});
  queue.activate(); queue.add(files(5));
  assert.equal(signals.length, 3);
  queue.deactivate();
  await flush();
  assert.ok(signals.every((signal) => signal.aborted));
  assert.equal(signals.length, 3);
  assert.equal(queue.getSnapshot().length, 0);
});

test('waiting uploads retain their destination when later uploads target another folder', async () => {
  const requests = [];
  const queue = new UploadQueue((file, _name, _progress, _signal, folderId) => new Promise((resolve) => { requests.push({ name: file.name, folderId, resolve }); }), () => {}, () => {});
  queue.activate();
  queue.add(files(4), 12);
  queue.add(files(1), null);
  assert.deepEqual(requests.map((item) => item.folderId), [12, 12, 12]);
  requests[0].resolve(); await flush();
  assert.equal(requests[3].folderId, 12);
  requests[1].resolve(); await flush();
  assert.equal(requests[4].folderId, null);
  assert.deepEqual(queue.getSnapshot().map((item) => item.folderId), [12, 12, 12, 12, null]);
  queue.deactivate();
});
