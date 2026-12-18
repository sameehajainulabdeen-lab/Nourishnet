import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import FoodRequest from '@/models/FoodRequest';
import FoodListing from '@/models/FoodListing';
import { verifyToken } from '@/lib/auth';
import { dispatchNotification } from '@/lib/notify';
import { emitGlobal, emitToRequest, emitToUser } from '@/lib/socket';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;

        const request = await FoodRequest.findById(id).populate('listingId');
        if (!request) {
            return NextResponse.json({ error: 'Request not found' }, { status: 404 });
        }

        const listing = request.listingId as any;
        const isDonor = listing.donorId.toString() === user.id;
        const isRecipient = request.recipientId.toString() === user.id;

        if (!isDonor && !isRecipient) {
            return NextResponse.json({ error: 'Not authorized to complete this transaction' }, { status: 403 });
        }

        if (request.status !== 'ACCEPTED') {
            return NextResponse.json({ error: 'Only accepted requests can be confirmed as completed' }, { status: 400 });
        }

        request.status = 'COMPLETED';
        request.updatedAt = new Date();
        await request.save();

        await FoodListing.findByIdAndUpdate(listing._id, { status: 'PICKED_UP' });

        // Notify both counterpart and recipient cleanly
        await dispatchNotification({
            recipientId: request.recipientId,
            senderId: user.id,
            title: 'Pickup Confirmed & Completed!',
            message: `Your food pickup for "${listing.title}" is confirmed! Leave a community trust review on your Dashboard.`,
            type: 'PICKUP_CONFIRMED',
            link: '/dashboard',
        });

        await dispatchNotification({
            recipientId: listing.donorId,
            senderId: user.id,
            title: 'Donation Handover Completed!',
            message: `Handover for "${listing.title}" has been marked COMPLETED. Thank you for saving food waste!`,
            type: 'PICKUP_CONFIRMED',
            link: '/dashboard',
        });

        emitToUser(request.recipientId.toString(), 'request:updated', { action: 'COMPLETED', requestId: request._id });
        emitToUser(listing.donorId.toString(), 'request:updated', { action: 'COMPLETED', requestId: request._id });
        emitToRequest(id, 'request:updated', { action: 'COMPLETED', requestId: request._id });
        emitGlobal('listing:updated', { action: 'PICKED_UP', listingId: listing._id });
        emitGlobal('impact:updated', { action: 'HANDOVER_COMPLETED' });

        return NextResponse.json(
            {
                message: 'Food pickup successfully confirmed and completed',
                request,
                listingStatus: 'PICKED_UP',
            },
            { status: 200 }
        );
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
