import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
after(() => server.close());
const { api } = await server.ssrLoadModule('/src/api/http.ts');
const auth = await server.ssrLoadModule('/src/api/auth.ts');
const files = await server.ssrLoadModule('/src/api/files.ts');
const errors = await server.ssrLoadModule('/src/api/errors.ts');
const polling = await server.ssrLoadModule('/src/features/files/use-compression-job.ts');
const user = await server.ssrLoadModule('/src/api/user.ts');
const folders = await server.ssrLoadModule('/src/api/folders.ts');
const directory = await server.ssrLoadModule('/src/features/folders/use-directory.ts');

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

test('file details use the existing metadata endpoint', async () => {
  api.defaults.adapter = async (config) => {
    assert.equal(config.url, '/file/7/res');
    assert.equal(config.method, 'get');
    assert.equal(config.withCredentials, true);
    return { data: { message: 'User files fetched successfully', data: { id: 7, filename: 'image.png' } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.equal((await files.getFile(7)).filename, 'image.png');
});

test('single-file upload sends multipart data and passes progress and abort signal', async () => {
  const file = new File(['data'], 'sample.png', { type: 'image/png' });
  const controller = new AbortController();
  let progress;
  api.defaults.adapter = async (config) => {
    assert.equal(config.url, '/file/upload-file');
    assert.equal(config.method, 'post');
    assert.equal(config.signal, controller.signal);
    assert.equal(config.data.get('file'), file);
    assert.equal(config.data.get('fileName'), 'renamed');
    config.onUploadProgress({ loaded: 99, total: 100 });
    return { data: {}, status: 201, statusText: 'Created', headers: {}, config };
  };
  await files.uploadFile(file, 'renamed', (value) => { progress = value; }, controller.signal);
  assert.equal(progress, 99);
});

test('folder API uses the existing root, nested, breadcrumb, and mutation contracts', async () => {
  const requests = [];
  api.defaults.adapter = async (config) => {
    requests.push(config);
    const data = config.url?.endsWith('/breadcrumbs') ? { data: [{ id: 3, name: 'Work' }] } : { data: { currentFolder: null, subfolders: [], files: [] } };
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
  await folders.getFolderContents(null);
  await folders.getFolderContents(3);
  assert.deepEqual(await folders.getBreadcrumbs(3), [{ id: 3, name: 'Work' }]);
  await folders.createFolder('Notes', 'Description', null);
  await folders.createFolder('Nested', null, 3);
  await folders.renameFolder(3, 'New name');
  await folders.moveFile(7, null);
  await folders.moveFile(7, 3);
  await folders.deleteFolder(3);
  assert.deepEqual(requests.map((request) => [request.method, request.url]), [
    ['get', '/folder/contents'], ['get', '/folder/3/contents'], ['post', '/folder/3/breadcrumbs'],
    ['post', '/folder/'], ['post', '/folder/'], ['patch', '/folder/rename/3'],
    ['post', '/folder/7/move'], ['post', '/folder/7/move'], ['delete', '/folder/3']
  ]);
  assert.deepEqual(JSON.parse(requests[3].data), { name: 'Notes', desc: 'Description', parentId: null });
  assert.deepEqual(JSON.parse(requests[4].data), { name: 'Nested', desc: null, parentId: 3 });
  assert.deepEqual(JSON.parse(requests[5].data), { name: 'New name' });
  assert.deepEqual(JSON.parse(requests[6].data), { folderId: null });
  assert.deepEqual(JSON.parse(requests[7].data), { folderId: 3 });
  assert.ok(requests.every((request) => request.withCredentials));
});

test('file list queries and invalidation target the selected directory', async () => {
  const requested = [];
  api.defaults.adapter = async (config) => {
    requested.push(config.params);
    return { data: { data: [], metadata: { total: 0, page: 1, limit: 10 } }, status: 200, statusText: 'OK', headers: {}, config };
  };
  await files.getFiles({ page: 1, limit: 10, folderId: 'root' });
  await files.getFiles({ page: 2, limit: 10, folderId: 3, search: 'a', type: 'img' });
  assert.deepEqual(requested, [{ page: 1, limit: 10, folderId: 'root' }, { page: 2, limit: 10, folderId: 3, search: 'a', type: 'img' }]);
  assert.equal(directory.folderPath(null), '/files');
  assert.equal(directory.folderPath(3), '/folders/3');
  const invalidations = [];
  directory.invalidateDirectory({ invalidateQueries: (options) => { invalidations.push(options); } }, 3);
  assert.deepEqual(invalidations[0].queryKey, ['directory', 3]);
  assert.equal(invalidations[1].predicate({ queryKey: ['files', { folderId: 3 }] }), true);
  assert.equal(invalidations[1].predicate({ queryKey: ['files', { folderId: 'root' }] }), false);
});

test('upload passes a folder ID only for nested destinations', async () => {
  const file = new File(['data'], 'sample.png', { type: 'image/png' });
  const folderIds = [];
  api.defaults.adapter = async (config) => {
    folderIds.push(config.data.get('folderId'));
    return { data: {}, status: 201, statusText: 'Created', headers: {}, config };
  };
  await files.uploadFile(file, 'sample', undefined, undefined, 3);
  await files.uploadFile(file, 'sample', undefined, undefined, null);
  assert.deepEqual(folderIds, ['3', null]);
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

test('user profile and storage requests follow existing contracts', async () => {
  const requests = [];
  api.defaults.adapter = async (config) => {
    requests.push(config);
    const data = config.url === '/user/name' ? { data: { id: 1, name: 'Updated' } } : { data: { used: 10, limit: 100, available: 90 } };
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.equal((await user.updateName('Updated')).name, 'Updated');
  assert.deepEqual(JSON.parse(requests[0].data), { name: 'Updated' });
  assert.equal(requests[0].method, 'patch');
  assert.deepEqual(await user.getStorage(), { used: 10, limit: 100, available: 90 });
  assert.equal(requests[1].url, '/user/storage');
  assert.equal(requests[1].withCredentials, true);
});

test('avatar uses private streaming and multipart avatar field', async () => {
  const blob = new Blob(['image'], { type: 'image/webp' });
  const file = new File(['image'], 'avatar.webp', { type: 'image/webp' });
  const requests = [];
  api.defaults.adapter = async (config) => {
    requests.push(config);
    return { data: config.method === 'get' ? blob : {}, status: 200, statusText: 'OK', headers: {}, config };
  };
  assert.equal(await user.getAvatar(), blob);
  await user.uploadAvatar(file);
  await user.removeAvatar();
  assert.equal(requests[0].url, '/user/avatar');
  assert.equal(requests[0].responseType, 'blob');
  assert.equal(requests[0].withCredentials, true);
  assert.equal(requests[1].data.get('avatar'), file);
  assert.equal(requests[2].method, 'delete');
});

test('missing avatar is a fallback and storage limit has a helpful message', async () => {
  api.defaults.adapter = async () => { throw { isAxiosError: true, response: { status: 404 } }; };
  assert.equal(await user.getAvatar(), null);
  const quota = { isAxiosError: true, response: { status: 413, data: { message: 'Storage limit exceeded' } } };
  assert.match(errors.getApiErrorMessage(quota, 'fallback'), /storage space/i);
});

test('password change sends only the backend password fields with credentials', async () => {
  api.defaults.adapter = async (config) => {
    assert.equal(config.method, 'post');
    assert.equal(config.url, '/user/change-password');
    assert.equal(config.withCredentials, true);
    assert.deepEqual(JSON.parse(config.data), { oldPassword: 'old-password', newPassword: 'new-password' });
    return { data: { message: 'User password changed succesfully' }, status: 200, statusText: 'OK', headers: {}, config };
  };
  await user.changePassword('old-password', 'new-password');
});
