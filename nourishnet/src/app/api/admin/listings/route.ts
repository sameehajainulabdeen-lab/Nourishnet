import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import FoodListing from '@/models/FoodListing';
import { verifyToken } from '@/lib/auth';
import { emitGlobal } from '@/lib/socket';
import { dispatchNotification } from '@/lib/notify';

// GET /api/admin/listings - List all listings for moderation
export async function GET(req: Request) {
    try {
        await dbConnect();
        const admin = verifyToken(req);
        if (!admin || admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const status = searchParams.get('status');
        const query: any = {};
        if (status && status !== 'ALL') query.status = status;

        const listings = await FoodListing.find(query)
            .populate('donorId', 'name role organizationName avgRating isVerified')
            .sort({ createdAt: -1 })
            .limit(100);

        return NextResponse.json(listings);
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

// DELETE /api/admin/listings - Admin moderation purge
export async function DELETE(req: Request) {
    try {
        await dbConnect();
        const admin = verifyToken(req);
        if (!admin || admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const listingId = searchParams.get('listingId');

        if (!listingId) {
            return NextResponse.json({ error: 'Listing ID is required' }, { status: 400 });
        }

        const listing = await FoodListing.findByIdAndDelete(listingId);
        if (!listing) {
            return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
        }

        await dispatchNotification({
            recipientId: listing.donorId,
            senderId: admin.id,
            title: 'Listing Removed by Moderator',
            message: `Your food listing "${listing.title}" was removed by a platform administrator.`,
            type: 'LISTING_UPDATED',
            link: '/dashboard',
        });

        emitGlobal('listing:updated', { action: 'MODERATED', listingId });
        emitGlobal('impact:updated', { action: 'LISTING_MODERATED' });

        return NextResponse.json({ message: 'Listing moderated and deleted successfully' });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
