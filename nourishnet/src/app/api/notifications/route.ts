import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import dbConnect from '@/lib/db';
import Notification from '@/models/Notification';

const verifyToken = (req: Request) => {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    try {
        return jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
    } catch (error) {
        return null;
    }
};

// GET /api/notifications - Fetch user's notifications and unread count
export async function GET(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const notifications = await Notification.find({ recipientId: user.id })
            .populate('senderId', 'name email role')
            .sort({ createdAt: -1 })
            .limit(30);

        const unreadCount = await Notification.countDocuments({
            recipientId: user.id,
            isRead: false
        });

        return NextResponse.json({ notifications, unreadCount });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

// PATCH /api/notifications - Mark single or all notifications as read
export async function PATCH(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { id, markAll } = body;

        if (markAll) {
            await Notification.updateMany(
                { recipientId: user.id, isRead: false },
                { isRead: true }
            );
            return NextResponse.json({ message: 'All notifications marked as read' });
        }

        if (id) {
            await Notification.findOneAndUpdate(
                { _id: id, recipientId: user.id },
                { isRead: true }
            );
            return NextResponse.json({ message: 'Notification marked as read' });
        }

        return NextResponse.json({ error: 'Missing id or markAll parameter' }, { status: 400 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
