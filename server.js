import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const UPLOADS_DIR = path.resolve(__dirname, 'uploads', 'shorts');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const NO_HMR_VITE_CLIENT = `
export class ErrorOverlay extends HTMLElement {}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export function updateStyle(id, content) {
  let style = document.querySelector('style[data-vite-dev-id="' + CSS.escape(id) + '"]');
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = document.querySelector('style[data-vite-dev-id="' + CSS.escape(id) + '"]');
  if (style) style.remove();
}
`;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.use('/uploads/shorts', express.static(UPLOADS_DIR));

  app.post(
    '/api/shorts/upload',
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
      limit: '25mb',
    }),
    (req, res) => {
      try {
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length === 0) {
          res.status(400).json({ error: 'Empty video payload' });
          return;
        }
        const rawExt = String(req.headers['x-file-ext'] || 'mp4')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '');
        const ext = ['mp4', 'webm', 'mov'].includes(rawExt) ? rawExt : 'mp4';
        const fileName = `short_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const dest = path.join(UPLOADS_DIR, fileName);
        fs.writeFileSync(dest, body);
        res.json({ videoUrl: `/uploads/shorts/${fileName}` });
      } catch (err) {
        console.error('Short upload failed:', err);
        res.status(500).json({ error: 'Failed to store uploaded video' });
      }
    },
  );

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(NO_HMR_VITE_CLIENT);
      });
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: !hmrDisabled,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`HDRN's server listening on http://localhost:${PORT}`);
  });
}

startServer();
