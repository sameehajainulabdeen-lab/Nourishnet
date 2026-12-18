import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import FoodListing from '@/models/FoodListing';
import FoodRequest from '@/models/FoodRequest';
import ReviewRating from '@/models/ReviewRating';
import { verifyToken } from '@/lib/auth';
import { parseWeightKg } from '@/lib/ai';
import { emitGlobal } from '@/lib/socket';
import { dispatchBulkNotifications } from '@/lib/notify';

// GET /api/listings/[id] - Fetch single listing details with populated donor & donor's reviews
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        await dbConnect();
        const { id } = await params;

        const listing = await FoodListing.findById(id)
            .populate('donorId', 'name email role address phone avgRating reviewCount isVerified organizationName bio')
            .lean();

        if (!listing) {
            return NextResponse.json({ error: 'Food listing not found' }, { status: 404 });
        }

        let donorReviews: any[] = [];
        if (listing.donorId && (listing.donorId as any)._id) {
            donorReviews = await ReviewRating.find({ revieweeId: (listing.donorId as any)._id })
                .populate('reviewerId', 'name role')
                .sort({ createdAt: -1 })
                .limit(5)
                .lean();
        }

        return NextResponse.json({
            ...listing,
            donorReviews,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

// PUT /api/listings/[id] - Update listing (Owner only, before it is reserved or picked up)
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;
        const listing = await FoodListing.findById(id);

        if (!listing) {
            return NextResponse.json({ error: 'Food listing not found' }, { status: 404 });
        }

        if (listing.donorId.toString() !== user.id) {
            return NextResponse.json({ error: 'Not authorized to edit this listing' }, { status: 403 });
        }

        if (listing.status !== 'AVAILABLE') {
            return NextResponse.json({ error: 'Cannot modify a listing that is already reserved or completed' }, { status: 400 });
        }

        const body = await req.json();
        const {
            title,
            description,
            category,
            dietaryTags,
            quantity,
            estimatedWeightKg,
            pickupWindow,
            aiSafetyNotes,
            expiryDate,
            pickupLocation,
            imageUrls,
        } = body;

        if (title) listing.title = title.trim();
        if (description !== undefined) listing.description = description;
        if (category) listing.category = category;
        if (Array.isArray(dietaryTags)) listing.dietaryTags = dietaryTags;
        if (quantity) {
            listing.quantity = quantity;
            listing.estimatedWeightKg = parseWeightKg(quantity, estimatedWeightKg ? Number(estimatedWeightKg) : undefined);
        } else if (estimatedWeightKg) {
            listing.estimatedWeightKg = Number(estimatedWeightKg);
        }
        if (pickupWindow !== undefined) listing.pickupWindow = pickupWindow;
        if (aiSafetyNotes !== undefined) listing.aiSafetyNotes = aiSafetyNotes;
        if (expiryDate) listing.expiryDate = new Date(expiryDate);
        if (pickupLocation) listing.pickupLocation = pickupLocation;
        if (imageUrls !== undefined) listing.imageUrls = imageUrls;

        await listing.save();

        // Notify pending requesters about listing changes
        const pendingReqs = await FoodRequest.find({ listingId: id, status: 'PENDING' }).select('recipientId').lean();
        if (pendingReqs.length > 0) {
            await dispatchBulkNotifications(
                pendingReqs.map((r: any) => r.recipientId),
                {
                    senderId: user.id,
                    title: 'Food Listing Updated',
                    message: `The donor updated details for "${listing.title}" (${listing.quantity}). Check details before pickup.`,
                    type: 'LISTING_UPDATED',
                    link: `/listings/${listing._id}`,
                }
            );
        }

        emitGlobal('listing:updated', { action: 'UPDATED', listingId: listing._id });

        return NextResponse.json({
            message: 'Listing updated successfully',
            listing,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

// DELETE /api/listings/[id] - Cancel/delete listing (Owner only, before it is reserved)
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;
        const listing = await FoodListing.findById(id);

        if (!listing) {
            return NextResponse.json({ error: 'Food listing not found' }, { status: 404 });
        }

        if (listing.donorId.toString() !== user.id && user.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Not authorized to delete this listing' }, { status: 403 });
        }

        if (listing.status !== 'AVAILABLE' && user.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Cannot delete a listing that has already been reserved or completed' }, { status: 400 });
        }

        const pendingReqs = await FoodRequest.find({ listingId: id, status: { $in: ['PENDING', 'ACCEPTED'] } })
            .select('recipientId')
            .lean();

        await FoodListing.findByIdAndDelete(id);

        if (pendingReqs.length > 0) {
            await FoodRequest.updateMany(
                { listingId: id, status: 'PENDING' },
                { $set: { status: 'REJECTED', updatedAt: new Date() } }
            );
            await dispatchBulkNotifications(
                pendingReqs.map((r: any) => r.recipientId),
                {
                    senderId: user.id,
                    title: 'Food Listing Cancelled',
                    message: `"${listing.title}" was cancelled and removed from the platform.`,
                    type: 'LISTING_UPDATED',
                    link: '/listings',
                }
            );
        }

        emitGlobal('listing:updated', { action: 'DELETED', listingId: id });
        emitGlobal('impact:updated', { action: 'LISTING_DELETED' });

        return NextResponse.json({ message: 'Listing deleted successfully' });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
