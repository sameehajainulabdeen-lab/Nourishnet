import type { Server as SocketIOServer } from 'socket.io';

declare global {
    // eslint-disable-next-line no-var
    var __io: SocketIOServer | undefined;
}

export function getIO(): SocketIOServer | null {
    return globalThis.__io || null;
}

export function emitToUser(userId: string, event: string, payload: unknown) {
    const io = getIO();
    if (!io || !userId) return;
    io.to(`user:${userId}`).emit(event, payload);
}

export function emitToRole(role: string, event: string, payload: unknown) {
    const io = getIO();
    if (!io || !role) return;
    io.to(`role:${role}`).emit(event, payload);
}

export function emitToRequest(requestId: string, event: string, payload: unknown) {
    const io = getIO();
    if (!io || !requestId) return;
    io.to(`request:${requestId}`).emit(event, payload);
}

export function emitGlobal(event: string, payload: unknown) {
    const io = getIO();
    if (!io) return;
    io.emit(event, payload);
}
