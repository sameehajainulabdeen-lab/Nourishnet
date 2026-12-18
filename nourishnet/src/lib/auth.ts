import jwt from 'jsonwebtoken';

export interface AuthPayload {
    id: string;
    role: 'INDIVIDUAL' | 'BUSINESS' | 'NGO' | 'ADMIN';
}

export function verifyToken(req: Request): AuthPayload | null {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    try {
        return jwt.verify(token, process.env.JWT_SECRET || 'secret') as AuthPayload;
    } catch {
        return null;
    }
}
