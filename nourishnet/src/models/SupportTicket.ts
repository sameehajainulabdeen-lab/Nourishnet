import mongoose, { Schema, Document, Model } from 'mongoose';

export type SupportCategory =
    | 'GENERAL'
    | 'FOOD_SAFETY'
    | 'TECHNICAL_BUG'
    | 'PARTNER_VERIFICATION'
    | 'FEEDBACK';

export type SupportPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type SupportStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';

export interface ISupportTicket extends Document {
    name: string;
    email: string;
    userId?: mongoose.Types.ObjectId;
    category: SupportCategory;
    priority: SupportPriority;
    subject: string;
    message: string;
    status: SupportStatus;
    adminResponse?: string;
    respondedBy?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const SupportTicketSchema: Schema = new Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 120 },
        email: { type: String, required: true, trim: true, lowercase: true },
        userId: { type: Schema.Types.ObjectId, ref: 'User' },
        category: {
            type: String,
            enum: ['GENERAL', 'FOOD_SAFETY', 'TECHNICAL_BUG', 'PARTNER_VERIFICATION', 'FEEDBACK'],
            default: 'GENERAL',
        },
        priority: {
            type: String,
            enum: ['LOW', 'MEDIUM', 'HIGH'],
            default: 'MEDIUM',
        },
        subject: { type: String, required: true, trim: true, maxlength: 200 },
        message: { type: String, required: true, trim: true, maxlength: 3000 },
        status: {
            type: String,
            enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED'],
            default: 'OPEN',
        },
        adminResponse: { type: String, default: '' },
        respondedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

const SupportTicket: Model<ISupportTicket> =
    mongoose.models.SupportTicket || mongoose.model<ISupportTicket>('SupportTicket', SupportTicketSchema);

export default SupportTicket;
