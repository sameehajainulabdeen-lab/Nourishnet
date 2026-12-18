import mongoose from 'mongoose';
import Notification, { NotificationType } from '@/models/Notification';
import { emitToUser } from '@/lib/socket';

interface DispatchNotificationParams {
    recipientId: string | mongoose.Types.ObjectId;
    senderId?: string | mongoose.Types.ObjectId;
    title: string;
    message: string;
    type: NotificationType;
    link?: string;
}

/**
 * Persists a notification in MongoDB and emits a live Socket.IO event (`notification:new`)
 * so the recipient receives a live toast, badge update, and /notification.mp3.mpeg alert audio.
 */
export async function dispatchNotification({
    recipientId,
    senderId,
    title,
    message,
    type,
    link = '/dashboard',
}: DispatchNotificationParams) {
    try {
        const created = await Notification.create({
            recipientId,
            senderId,
            title,
            message,
            type,
            link,
        });

        const populated = await Notification.findById(created._id)
            .populate('senderId', 'name email role')
            .lean();

        emitToUser(recipientId.toString(), 'notification:new', populated || created);
        return populated || created;
    } catch (error) {
        console.error('Failed to dispatch notification:', error);
        return null;
    }
}

/**
 * Dispatches notifications to multiple users in parallel via DB insert + Socket.IO broadcast.
 */
export async function dispatchBulkNotifications(
    recipientIds: Array<string | mongoose.Types.ObjectId>,
    params: Omit<DispatchNotificationParams, 'recipientId'>
) {
    try {
        const uniqueIds = Array.from(new Set(recipientIds.map((id) => id.toString()))).filter(Boolean);
        if (uniqueIds.length === 0) return [];

        const docs = uniqueIds.map((rid) => ({
            recipientId: rid,
            senderId: params.senderId,
            title: params.title,
            message: params.message,
            type: params.type,
            link: params.link || '/dashboard',
        }));

        const inserted = await Notification.insertMany(docs);
        for (const notif of inserted) {
            const plain = typeof notif.toObject === 'function' ? notif.toObject() : notif;
            emitToUser(notif.recipientId.toString(), 'notification:new', plain);
        }
        return inserted;
    } catch (error) {
        console.error('Failed to dispatch bulk notifications:', error);
        return [];
    }
}
