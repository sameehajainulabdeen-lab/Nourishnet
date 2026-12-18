import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Message from '@/models/Message';
import FoodRequest from '@/models/FoodRequest';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { dispatchNotification } from '@/lib/notify';
import { emitToRequest, emitToUser } from '@/lib/socket';

// GET /api/messages - Fetch conversation history or active conversations list
export async function GET(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const requestId = searchParams.get('requestId');

        // Case 1: Fetch thread for specific requestId
        if (requestId) {
            const request = await FoodRequest.findById(requestId)
                .populate({
                    path: 'listingId',
                    populate: { path: 'donorId', select: 'name email role isVerified avgRating organizationName' },
                })
                .populate('recipientId', 'name email role isVerified avgRating organizationName');

            if (!request) {
                return NextResponse.json({ error: 'Food request not found' }, { status: 404 });
            }

            const listing = request.listingId as any;
            const donorIdStr = listing?.donorId?._id?.toString() || listing?.donorId?.toString();
            const isDonor = donorIdStr === user.id;
            const isRecipient =
                request.recipientId?._id?.toString() === user.id || request.recipientId?.toString() === user.id;

            if (!isDonor && !isRecipient) {
                return NextResponse.json({ error: 'Not authorized to view messages for this request' }, { status: 403 });
            }

            // Mark unread messages sent to this user as read & notify sender over Socket.IO
            const updateRes = await Message.updateMany(
                { requestId, recipientId: user.id, isRead: false },
                { isRead: true }
            );
            if (updateRes.modifiedCount > 0) {
                emitToRequest(requestId, 'message:read', { requestId, readerId: user.id });
            }

            const messages = await Message.find({ requestId })
                .populate('senderId', 'name email role')
                .sort({ createdAt: 1 });

            return NextResponse.json({
                request: {
                    _id: request._id,
                    status: request.status,
                    listingTitle: listing?.title || 'Food Donation',
                    listingId: listing?._id,
                    recipient: request.recipientId,
                    donor: listing?.donorId,
                    donorId: donorIdStr,
                },
                messages,
            });
        }

        // Case 2: Fetch all active chat threads for the user
        const allRequests = await FoodRequest.find({
            status: { $in: ['ACCEPTED', 'COMPLETED', 'PENDING'] },
        })
            .populate({
                path: 'listingId',
                select: 'title donorId status category',
                populate: { path: 'donorId', select: 'name email role isVerified avgRating organizationName' },
            })
            .populate('recipientId', 'name email role isVerified avgRating organizationName')
            .sort({ updatedAt: -1, createdAt: -1 });

        const myConversations = allRequests.filter((r: any) => {
            const donorIdStr = r.listingId?.donorId?._id?.toString() || r.listingId?.donorId?.toString();
            const isDonor = donorIdStr === user.id;
            const isRecipient = r.recipientId?._id?.toString() === user.id;
            return isDonor || isRecipient;
        });

        return NextResponse.json({ conversations: myConversations });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

// POST /api/messages - Send message inside an active food request with real-time Socket.IO emit
export async function POST(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { requestId, content } = body;

        if (!requestId || !content || !content.trim()) {
            return NextResponse.json({ error: 'Missing requestId or message content' }, { status: 400 });
        }

        const request = await FoodRequest.findById(requestId).populate('listingId');
        if (!request) {
            return NextResponse.json({ error: 'Food request not found' }, { status: 404 });
        }

        const listing = request.listingId as any;
        const isDonor = listing?.donorId?.toString() === user.id;
        const isRecipient = request.recipientId?.toString() === user.id;

        if (!isDonor && !isRecipient) {
            return NextResponse.json({ error: 'Not authorized to send messages in this request' }, { status: 403 });
        }

        const targetRecipientId = isDonor ? request.recipientId : listing.donorId;
        const senderUser = await User.findById(user.id).select('name').lean();

        const message = await Message.create({
            requestId,
            senderId: user.id,
            recipientId: targetRecipientId,
            content: content.trim(),
        });

        const populatedMessage = await Message.findById(message._id)
            .populate('senderId', 'name email role')
            .lean();

        // Emit message instantly to chat room and target user
        emitToRequest(requestId, 'message:new', populatedMessage);
        emitToUser(targetRecipientId.toString(), 'message:new', populatedMessage);

        // Dispatch notification with Socket.IO + audio trigger
        await dispatchNotification({
            recipientId: targetRecipientId,
            senderId: user.id,
            title: `New Message from ${senderUser?.name || 'Partner'}`,
            message: `Regarding "${listing?.title || 'Food Donation'}": "${content.trim().substring(0, 65)}"`,
            type: 'NEW_MESSAGE',
            link: `/messages?requestId=${requestId}`,
        });

        return NextResponse.json(populatedMessage, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
