import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
after(() => server.close());
const { FileArtwork } = await server.ssrLoadModule('/src/components/files/file-artwork.tsx');
const { default: FileActions } = await server.ssrLoadModule('/src/components/files/FileActions.tsx');

test('file artwork distinguishes supported image, PDF and Word types', () => {
  const render = (mimeType) => renderToStaticMarkup(React.createElement(FileArtwork, { mimeType }));
  const image = render('image/png');
  const pdf = render('application/pdf');
  const word = render('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  assert.match(pdf, />PDF</);
  assert.match(word, />DOC</);
  assert.match(image, /<circle/);
  assert.notEqual(image, pdf);
  assert.notEqual(pdf, word);
});

test('file actions initially render as a single accessible options button', () => {
  const file = { id: 1, filename: 'example.pdf', mimeType: 'application/pdf', folderId: null, size: 10, driveFileId: 'id', createdAt: '2026-01-01' };
  const tree = React.createElement(QueryClientProvider, { client: new QueryClient() }, React.createElement(FileActions, { file, onChanged() {} }));
  const html = renderToStaticMarkup(tree);
  assert.match(html, /aria-label="Options for example\.pdf"/);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, />Rename</);
  assert.doesNotMatch(html, />Delete</);
});
