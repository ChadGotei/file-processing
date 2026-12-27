import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
after(() => server.close());
const { api } = await server.ssrLoadModule('/src/api/http.ts');
const auth = await server.ssrLoadModule('/src/api/auth.ts');
const files = await server.ssrLoadModule('/src/api/files.ts');
const errors = await server.ssrLoadModule('/src/api/errors.ts');
const polling = await server.ssrLoadModule('/src/features/files/use-compression-job.ts');

test('authentication sends credentials and reads the cookie-session response', async () => {
  api.defaults.adapter = async (config) => {
    assert.equal(config.url, '/auth/login');
    assert.equal(config.withCredentials, true);
    assert.deepEqual(JSON.parse(config.data), { email: 'user@example.com', password: 'password' });
    return { data: { data: { id: 1, name: 'User' } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.equal((await auth.login({ email: 'user@example.com', password: 'password' })).id, 1);
});

test('file actions use the existing endpoint and body formats', async () => {
  const requests = [];
  api.defaults.adapter = async (config) => {
    requests.push(config);
    return { data: { data: [], metadata: { page: 1, limit: 10, total: 0 } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  await files.getFiles({ page: 1, limit: 10, search: 'photo', type: 'img' });
  await files.renameFile(7, 'new name');
  await files.deleteFiles([7, 8]);
  assert.deepEqual(requests[0].params, { page: 1, limit: 10, search: 'photo', type: 'img' });
  assert.equal(requests[1].url, '/file/7');
  assert.deepEqual(JSON.parse(requests[1].data), { fileName: 'new name' });
  assert.deepEqual(JSON.parse(requests[2].data), { fileIds: '7,8' });
});

test('compression submits quality and reads successive real job states', async () => {
  let polls = 0;
  api.defaults.adapter = async (config) => {
    if (config.method === 'post') {
      assert.equal(config.url, '/file/7/compress');
      assert.deepEqual(JSON.parse(config.data), { quality: 80 });
      return { data: { jobId: '42' }, status: 202, statusText: 'Accepted', headers: {}, config };
    }
    assert.equal(config.url, '/jobs/compression/42');
    return { data: { data: ++polls === 1 ? { status: 'active', progress: 45 } : { status: 'completed', progress: 100, result: { id: 9 } } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  const id = await files.startCompression(7, 80);
  assert.equal((await files.getCompressionJob(id)).progress, 45);
  assert.equal((await files.getCompressionJob(id)).result.id, 9);
});

test('preview fetches the authenticated file stream as a blob', async () => {
  const blob = new Blob(['image'], { type: 'image/png' });
  api.defaults.adapter = async (config) => {
    assert.equal(config.url, '/file/7');
    assert.deepEqual(config.params, { mode: 'view' });
    assert.equal(config.responseType, 'blob');
    assert.equal(config.withCredentials, true);
    return { data: blob, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.equal(await files.getFilePreview(7), blob);
});

test('compression includes an output format only when selected', async () => {
  const bodies = [];
  api.defaults.adapter = async (config) => {
    bodies.push(JSON.parse(config.data));
    return { data: { jobId: '42' }, status: 202, statusText: 'Accepted', headers: {}, config };
  };
  await files.startCompression(7, 75, 'webp');
  await files.startCompression(7, 75);
  assert.deepEqual(bodies, [{ quality: 75, format: 'webp' }, { quality: 75 }]);
});

test('polling distinguishes expired, temporary, and terminal states', () => {
  const temporary = { isAxiosError: true, response: { status: 503, data: { message: 'internal details' } } };
  const expired = { isAxiosError: true, response: { status: 404 } };
  const state = { error: null, errorUpdateCount: 0 };
  assert.equal(polling.compressionPollInterval(state), 2000);
  assert.equal(polling.compressionPollInterval({ ...state, data: { status: 'completed' } }), false);
  assert.equal(polling.compressionPollInterval({ ...state, data: { status: 'failed' } }), false);
  assert.equal(polling.compressionPollInterval({ ...state, error: expired }), false);
  assert.equal(polling.compressionPollInterval({ ...state, error: temporary, errorUpdateCount: 3 }), 16000);
  assert.equal(polling.shouldRetryCompression(0, temporary), true);
  assert.equal(polling.shouldRetryCompression(0, expired), false);
  assert.equal(errors.getApiErrorStatus(expired), 404);
  assert.doesNotMatch(errors.getApiErrorMessage(temporary, 'fallback'), /internal details/);
});
