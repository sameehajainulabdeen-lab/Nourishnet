import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import SupportTicket from '@/models/SupportTicket';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { dispatchBulkNotifications, dispatchNotification } from '@/lib/notify';
import { emitToRole, emitToUser } from '@/lib/socket';
import { sendSupportReplyEmail, sendSupportTicketEmail } from '@/lib/mailer';

// POST /api/support - Submit Support / Contact Us ticket (supports both Guests and logged-in Users)
export async function POST(req: Request) {
    try {
        await dbConnect();
        const caller = verifyToken(req);

        const body = await req.json();
        const { name, email, category, priority, subject, message } = body;

        if (!name || !name.trim() || !email || !email.trim() || !subject || !subject.trim() || !message || !message.trim()) {
            return NextResponse.json(
                { error: 'Please fill in your name, email, subject, and message.' },
                { status: 400 }
            );
        }

        const safeCategory = ['GENERAL', 'FOOD_SAFETY', 'TECHNICAL_BUG', 'PARTNER_VERIFICATION', 'FEEDBACK'].includes(
            category
        )
            ? category
            : 'GENERAL';

        const safePriority = ['LOW', 'MEDIUM', 'HIGH'].includes(priority)
            ? priority
            : safeCategory === 'FOOD_SAFETY'
            ? 'HIGH'
            : 'MEDIUM';

        const ticket = await SupportTicket.create({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            userId: caller?.id || undefined,
            category: safeCategory,
            priority: safePriority,
            subject: subject.trim(),
            message: message.trim(),
            status: 'OPEN',
        });

        // Notify all Admins in real time
        const admins = await User.find({ role: 'ADMIN' }).select('_id').lean();
        if (admins.length > 0) {
            await dispatchBulkNotifications(
                admins.map((a: any) => a._id),
                {
                    senderId: caller?.id,
                    title: `New ${safePriority} Support Ticket`,
                    message: `${ticket.name} (${safeCategory.replace('_', ' ')}): "${ticket.subject}"`,
                    type: 'SUPPORT_TICKET',
                    link: '/admin?tab=support',
                }
            );
        }

        // Send confirmation notification to authenticated sender
        if (caller?.id) {
            await dispatchNotification({
                recipientId: caller.id,
                title: 'Support Request Received',
                message: `We logged your ticket "${ticket.subject}". Our support team will respond shortly.`,
                type: 'SYSTEM_ALERT',
                link: '/contact',
            });
        }

        emitToRole('ADMIN', 'support:updated', { action: 'CREATED', ticketId: ticket._id });

        // Dispatch Nodemailer SMTP notification to SUPPORT_EMAIL (sameehajainulabdeen@gmail.com)
        const mailResult = await sendSupportTicketEmail({
            _id: ticket._id.toString(),
            name: ticket.name,
            email: ticket.email,
            category: ticket.category,
            priority: ticket.priority,
            subject: ticket.subject,
            message: ticket.message,
        });

        return NextResponse.json(
            {
                message: 'Your support message has been submitted! Our team will respond shortly.',
                ticket,
                emailNotification: mailResult,
            },
            { status: 201 }
        );
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Failed to submit support request' }, { status: 500 });
    }
}

// GET /api/support - Fetch tickets (Admin sees all; Authenticated users see their own tickets)
export async function GET(req: Request) {
    try {
        await dbConnect();
        const caller = verifyToken(req);
        if (!caller) {
            return NextResponse.json({ error: 'Authentication required to view ticket history' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const status = searchParams.get('status');

        if (caller.role === 'ADMIN') {
            const query: any = {};
            if (status && status !== 'ALL') query.status = status;

            const tickets = await SupportTicket.find(query)
                .populate('userId', 'name email role organizationName')
                .populate('respondedBy', 'name email')
                .sort({ createdAt: -1 })
                .limit(100);

            return NextResponse.json(tickets);
        }

        const userDoc = await User.findById(caller.id).select('email').lean();
        const myTickets = await SupportTicket.find({
            $or: [
                { userId: caller.id },
                ...(userDoc?.email ? [{ email: userDoc.email.toLowerCase() }] : []),
            ],
        })
            .sort({ createdAt: -1 })
            .limit(50);

        return NextResponse.json(myTickets);
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Failed to load support tickets' }, { status: 500 });
    }
}

// PATCH /api/support - Admin responds to or resolves a support ticket
export async function PATCH(req: Request) {
    try {
        await dbConnect();
        const admin = verifyToken(req);
        if (!admin || admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
        }

        const { ticketId, status, adminResponse } = await req.json();
        if (!ticketId) {
            return NextResponse.json({ error: 'Ticket ID is required' }, { status: 400 });
        }

        const updateFields: any = { respondedBy: admin.id };
        if (status && ['OPEN', 'IN_PROGRESS', 'RESOLVED'].includes(status)) {
            updateFields.status = status;
        }
        if (adminResponse !== undefined) {
            updateFields.adminResponse = adminResponse.trim();
        }

        const updated = await SupportTicket.findByIdAndUpdate(
            ticketId,
            { $set: updateFields },
            { new: true }
        )
            .populate('userId', 'name email role')
            .populate('respondedBy', 'name email');

        if (!updated) {
            return NextResponse.json({ error: 'Support ticket not found' }, { status: 404 });
        }

        // Notify registered submitter via live Socket.IO notification
        let targetUserId = updated.userId ? (updated.userId as any)._id?.toString() || updated.userId.toString() : null;
        if (!targetUserId && updated.email) {
            const matchedUser = await User.findOne({ email: updated.email.toLowerCase() }).select('_id').lean();
            if (matchedUser) targetUserId = matchedUser._id.toString();
        }

        if (targetUserId) {
            await dispatchNotification({
                recipientId: targetUserId,
                senderId: admin.id,
                title: `Support Update (${updated.status.replace('_', ' ')})`,
                message: updated.adminResponse
                    ? `Admin replied to "${updated.subject}": "${updated.adminResponse.substring(0, 80)}"`
                    : `Your support ticket "${updated.subject}" status changed to ${updated.status}.`,
                type: 'SUPPORT_REPLY',
                link: '/contact',
            });
            emitToUser(targetUserId, 'support:updated', { action: 'UPDATED', ticketId: updated._id });
        }

        emitToRole('ADMIN', 'support:updated', { action: 'UPDATED', ticketId: updated._id });

        if (updated.adminResponse && updated.email) {
            await sendSupportReplyEmail({
                toEmail: updated.email,
                recipientName: updated.name,
                subject: updated.subject,
                status: updated.status,
                adminResponse: updated.adminResponse,
            });
        }

        return NextResponse.json({
            message: 'Support ticket updated',
            ticket: updated,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Failed to update support ticket' }, { status: 500 });
    }
}
