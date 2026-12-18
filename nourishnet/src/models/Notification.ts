import mongoose, { Schema, Document, Model } from 'mongoose';

export type NotificationType =
    | 'NEW_LISTING'
    | 'LISTING_UPDATED'
    | 'REQUEST_RECEIVED'
    | 'REQUEST_ACCEPTED'
    | 'REQUEST_REJECTED'
    | 'PICKUP_CONFIRMED'
    | 'NEW_MESSAGE'
    | 'NEW_REVIEW'
    | 'ACCOUNT_VERIFIED'
    | 'SUPPORT_TICKET'
    | 'SUPPORT_REPLY'
    | 'SYSTEM_ALERT';

export interface INotification extends Document {
    recipientId: mongoose.Types.ObjectId;
    senderId?: mongoose.Types.ObjectId;
    title: string;
    message: string;
    type: NotificationType;
    link?: string;
    isRead: boolean;
    createdAt: Date;
}

const NotificationSchema: Schema = new Schema({
    recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
        type: String,
        enum: [
            'NEW_LISTING',
            'LISTING_UPDATED',
            'REQUEST_RECEIVED',
            'REQUEST_ACCEPTED',
            'REQUEST_REJECTED',
            'PICKUP_CONFIRMED',
            'NEW_MESSAGE',
            'NEW_REVIEW',
            'ACCOUNT_VERIFIED',
            'SUPPORT_TICKET',
            'SUPPORT_REPLY',
            'SYSTEM_ALERT',
        ],
        required: true,
    },
    link: { type: String, default: '/dashboard' },
    isRead: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
});

const Notification: Model<INotification> =
    mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);

export default Notification;
