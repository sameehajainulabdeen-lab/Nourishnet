import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import FoodRequest from '@/models/FoodRequest';
import FoodListing from '@/models/FoodListing';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { dispatchNotification } from '@/lib/notify';
import { emitToUser } from '@/lib/socket';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;
        const body = await req.json();

        const listing = await FoodListing.findById(id);
        if (!listing) {
            return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
        }

        if (listing.status !== 'AVAILABLE') {
            return NextResponse.json({ error: 'Listing is not available' }, { status: 400 });
        }

        if (listing.donorId.toString() === user.id) {
            return NextResponse.json({ error: 'You cannot request your own donation' }, { status: 400 });
        }

        const existingReq = await FoodRequest.findOne({ listingId: id, recipientId: user.id });
        if (existingReq) {
            return NextResponse.json({ error: 'Request already exists' }, { status: 400 });
        }

        const requester = await User.findById(user.id).select('name organizationName').lean();
        const requesterLabel = requester?.organizationName || requester?.name || 'A community member';

        const request = await FoodRequest.create({
            listingId: id,
            recipientId: user.id,
            message: body.message || 'I would like to request this food.',
            status: 'PENDING',
        });

        await dispatchNotification({
            recipientId: listing.donorId,
            senderId: user.id,
            title: 'New Food Request Received',
            message: `${requesterLabel} requested "${listing.title}": "${body.message || 'I would like to request this food.'}"`,
            type: 'REQUEST_RECEIVED',
            link: '/dashboard',
        });

        emitToUser(listing.donorId.toString(), 'request:updated', {
            action: 'CREATED',
            requestId: request._id,
            listingId: listing._id,
        });

        return NextResponse.json(request, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
