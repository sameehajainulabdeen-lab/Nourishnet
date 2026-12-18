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
        const { status } = await req.json();

        if (!['ACCEPTED', 'REJECTED'].includes(status)) {
            return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
        }

        const request = await FoodRequest.findById(id).populate('listingId');
        if (!request) {
            return NextResponse.json({ error: 'Request not found' }, { status: 404 });
        }

        const listing = request.listingId as any;
        if (listing.donorId.toString() !== user.id) {
            return NextResponse.json({ error: 'Not authorized to respond to this request' }, { status: 403 });
        }

        request.status = status;
        request.updatedAt = new Date();
        await request.save();

        if (status === 'ACCEPTED') {
            await FoodListing.findByIdAndUpdate(listing._id, { status: 'RESERVED' });

            // Cascade reject all other competing PENDING requests on this listing
            const otherPending = await FoodRequest.find({
                listingId: listing._id,
                _id: { $ne: request._id },
                status: 'PENDING',
            });

            if (otherPending.length > 0) {
                await FoodRequest.updateMany(
                    { listingId: listing._id, _id: { $ne: request._id }, status: 'PENDING' },
                    { $set: { status: 'REJECTED', updatedAt: new Date() } }
                );

                for (const other of otherPending) {
                    await dispatchNotification({
                        recipientId: other.recipientId,
                        senderId: user.id,
                        title: 'Food Item Reserved by Another Recipient',
                        message: `"${listing.title}" has been reserved for another community member. Browse other nearby donations!`,
                        type: 'REQUEST_REJECTED',
                        link: '/listings',
                    });
                    emitToUser(other.recipientId.toString(), 'request:updated', {
                        action: 'REJECTED',
                        requestId: other._id,
                    });
                }
            }

            emitGlobal('listing:updated', { action: 'RESERVED', listingId: listing._id });
        }

        await dispatchNotification({
            recipientId: request.recipientId,
            senderId: user.id,
            title: status === 'ACCEPTED' ? 'Food Request Accepted!' : 'Food Request Declined',
            message:
                status === 'ACCEPTED'
                    ? `Your request for "${listing.title}" has been accepted! Coordinate pickup via direct chat.`
                    : `Your request for "${listing.title}" was not approved by the donor.`,
            type: status === 'ACCEPTED' ? 'REQUEST_ACCEPTED' : 'REQUEST_REJECTED',
            link: status === 'ACCEPTED' ? `/messages?requestId=${request._id}` : '/dashboard',
        });

        emitToUser(request.recipientId.toString(), 'request:updated', { action: status, requestId: request._id });
        emitToRequest(id, 'request:updated', { action: status, requestId: request._id });

        return NextResponse.json(request);
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
