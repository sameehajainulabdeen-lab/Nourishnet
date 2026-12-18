import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import FoodListing from '@/models/FoodListing';
import FoodRequest from '@/models/FoodRequest';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { dispatchNotification } from '@/lib/notify';
import { emitToUser } from '@/lib/socket';

// POST /api/messages/start - Open or create a direct Donor <-> Recipient conversation for any listing
export async function POST(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Please sign in to chat with donors or recipients' }, { status: 401 });
        }

        const { listingId, initialMessage } = await req.json();
        if (!listingId) {
            return NextResponse.json({ error: 'Missing listingId' }, { status: 400 });
        }

        const listing = await FoodListing.findById(listingId);
        if (!listing) {
            return NextResponse.json({ error: 'Food listing not found' }, { status: 404 });
        }

        const isDonor = listing.donorId.toString() === user.id;

        if (isDonor) {
            const latestReq = await FoodRequest.findOne({ listingId })
                .sort({ updatedAt: -1, createdAt: -1 })
                .lean();
            if (!latestReq) {
                return NextResponse.json(
                    { error: 'No recipient has requested this listing yet. Chats unlock as soon as someone requests it.' },
                    { status: 404 }
                );
            }
            return NextResponse.json({ requestId: latestReq._id, created: false });
        }

        // Recipient opening or starting chat with Donor
        let request = await FoodRequest.findOne({ listingId, recipientId: user.id });
        let created = false;

        if (!request) {
            if (listing.status !== 'AVAILABLE') {
                return NextResponse.json(
                    { error: `This food item is currently ${listing.status.toLowerCase()} and not accepting new chat inquiries.` },
                    { status: 400 }
                );
            }

            const requester = await User.findById(user.id).select('name organizationName').lean();
            const requesterLabel = requester?.organizationName || requester?.name || 'A community recipient';
            const intro =
                initialMessage?.trim() ||
                `Hi! I am interested in "${listing.title}" and would like to coordinate pickup details via chat.`;

            request = await FoodRequest.create({
                listingId,
                recipientId: user.id,
                status: 'PENDING',
                message: intro,
            });
            created = true;

            await dispatchNotification({
                recipientId: listing.donorId,
                senderId: user.id,
                title: 'New Food Inquiry & Chat Started',
                message: `${requesterLabel} started a chat regarding "${listing.title}".`,
                type: 'REQUEST_RECEIVED',
                link: `/messages?requestId=${request._id}`,
            });

            emitToUser(listing.donorId.toString(), 'request:updated', {
                action: 'CREATED',
                requestId: request._id,
                listingId: listing._id,
            });
        }

        return NextResponse.json({ requestId: request._id, created }, { status: created ? 201 : 200 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
