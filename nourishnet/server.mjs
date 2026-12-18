import { createServer } from 'http';
import fs from 'fs';
import path from 'path';
import next from 'next';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';

// Load .env manually when starting standalone Node server
const envPath = path.join(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
    const envLines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of envLines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx > 0) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim();
            if (!process.env[key]) {
                process.env[key] = val;
            }
        }
    }
}

const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const dev = !isProd;
const hostname = process.env.HOSTNAME || 'localhost';
const port = parseInt(process.env.PORT || '3000', 10);

// Use webpack in dev custom server mode to prevent Turbopack multi-worker heap exhaustion on Windows
const app = next({
    dev,
    dir: process.cwd(),
    hostname,
    port,
    webpack: dev ? true : undefined,
    turbopack: dev ? false : undefined,
});
const handle = app.getRequestHandler();

app.prepare().then(() => {
    const upgradeHandler = app.getUpgradeHandler();
    const httpServer = createServer((req, res) => {
        handle(req, res);
    });

    const io = new SocketIOServer(httpServer, {
        path: '/api/socket_io',
        addTrailingSlash: false,
        destroyUpgrade: false,
        cors: {
            origin: '*',
            methods: ['GET', 'POST'],
        },
    });

    // Forward Next.js HMR WebSocket upgrades cleanly without Socket.IO interfering
    httpServer.on('upgrade', (req, socket, head) => {
        if (!req.url?.startsWith('/api/socket_io')) {
            upgradeHandler(req, socket, head);
        }
    });

    // Attach globally so Next.js Route Handlers can emit real-time notifications & messages
    globalThis.__io = io;

    io.use((socket, nextMiddleware) => {
        const token = socket.handshake.auth?.token;
        if (!token) {
            socket.data.user = null;
            return nextMiddleware();
        }
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
            socket.data.user = decoded;
            return nextMiddleware();
        } catch {
            socket.data.user = null;
            return nextMiddleware();
        }
    });

    io.on('connection', (socket) => {
        const user = socket.data.user;
        if (user?.id) {
            socket.join(`user:${user.id}`);
            if (user.role) {
                socket.join(`role:${user.role}`);
            }
        }

        // Allow client to dynamically authenticate after Redux hydration without waiting for socket recreate
        socket.on('authenticate', (token) => {
            if (!token || typeof token !== 'string') return;
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
                socket.data.user = decoded;
                if (decoded?.id) {
                    socket.join(`user:${decoded.id}`);
                    if (decoded.role) {
                        socket.join(`role:${decoded.role}`);
                    }
                    socket.emit('authenticated', { userId: decoded.id, role: decoded.role });
                }
            } catch {
                // Ignore invalid token
            }
        });

        socket.on('join_request', (requestId) => {
            if (requestId && typeof requestId === 'string') {
                socket.join(`request:${requestId}`);
            }
        });

        socket.on('leave_request', (requestId) => {
            if (requestId && typeof requestId === 'string') {
                socket.leave(`request:${requestId}`);
            }
        });

        socket.on('mark_read', ({ requestId }) => {
            if (requestId && typeof requestId === 'string') {
                socket.to(`request:${requestId}`).emit('message:read', {
                    requestId,
                    readerId: socket.data.user?.id || null,
                });
            }
        });

        socket.on('typing', ({ requestId, isTyping, senderName }) => {
            if (requestId && typeof requestId === 'string') {
                socket.to(`request:${requestId}`).emit('typing', {
                    requestId,
                    isTyping: Boolean(isTyping),
                    senderId: socket.data.user?.id || null,
                    senderName: senderName || 'Partner',
                });
            }
        });
    });

    httpServer.listen(port, () => {
        console.log(`> NourishNet Server + Socket.IO ready on http://${hostname}:${port} (${dev ? 'development' : 'production'})`);
    });
});
