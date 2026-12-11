import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { logger } from './logger.js';
import { manager } from './manager.js';
import { WEB_DIST } from './paths.js';
import { errorHandler, router } from './routes.js';
import { localAddresses } from './tv/discovery.js';

const PORT = Number(process.env.PORT ?? 4000);
const HOST = process.env.HOST ?? '0.0.0.0';

const app = express();
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use('/api', router);
app.use('/api', errorHandler);

// En producción (npm run build && npm start) el backend también sirve el frontend compilado.
if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST, { extensions: ['html'] }));
  app.use((_req, res) => res.sendFile(path.join(WEB_DIST, 'index.html')));
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const broadcast = (msg: object) => {
  const data = JSON.stringify(msg);
  for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) client.send(data);
};

wss.on('connection', (socket) => {
  socket.send(JSON.stringify({ type: 'snapshot', data: manager.snapshot() }));
  socket.send(JSON.stringify({ type: 'logs', data: logger.recent(100) }));
});

manager.on('tv-state', (payload) => broadcast({ type: 'tv-state', data: payload }));
manager.on('config', () => broadcast({ type: 'snapshot', data: manager.snapshot() }));
logger.on('entry', (entry) => broadcast({ type: 'log', data: entry }));

manager.init();

server.listen(PORT, HOST, () => {
  logger.info('server', `Servicio local escuchando en http://localhost:${PORT}`);
  for (const ip of localAddresses()) logger.info('server', `En tu red: http://${ip}:${PORT}`);
});

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    server.close();
    process.exit(0);
  });
}
