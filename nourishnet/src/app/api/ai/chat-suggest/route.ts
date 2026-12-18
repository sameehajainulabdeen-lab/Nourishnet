import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import FoodRequest from '@/models/FoodRequest';
import Message from '@/models/Message';
import { verifyToken } from '@/lib/auth';
import { generateChatSuggestions } from '@/lib/ai';

// POST /api/ai/chat-suggest - Generate context-aware pickup coordination replies for active chat thread
export async function POST(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { requestId } = await req.json();
        if (!requestId) {
            return NextResponse.json({ error: 'Missing requestId' }, { status: 400 });
        }

        const request = await FoodRequest.findById(requestId).populate('listingId');
        if (!request) {
            return NextResponse.json({ error: 'Request not found' }, { status: 404 });
        }

        const listing = request.listingId as any;
        const isDonor = listing?.donorId?.toString() === user.id;
        const isRecipient = request.recipientId?.toString() === user.id;

        if (!isDonor && !isRecipient) {
            return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
        }

        const lastMsg = await Message.findOne({ requestId }).sort({ createdAt: -1 }).lean();

        const suggestions = generateChatSuggestions({
            listingTitle: listing?.title || 'Food Donation',
            status: request.status,
            isDonor,
            lastMessage: lastMsg?.content || '',
        });

        return NextResponse.json({ suggestions });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
