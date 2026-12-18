import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import FoodListing from '@/models/FoodListing';
import FoodRequest from '@/models/FoodRequest';
import ReviewRating from '@/models/ReviewRating';
import { verifyToken } from '@/lib/auth';
import { parseWeightKg } from '@/lib/ai';

export async function GET(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Fetch both reviews written BY caller and reviews received BY caller so UI can display View Review cleanly
        const relatedReviews = await ReviewRating.find({
            $or: [{ reviewerId: user.id }, { revieweeId: user.id }],
        })
            .populate('reviewerId', 'name role organizationName')
            .populate('revieweeId', 'name role organizationName')
            .lean();

        const myReviewByReq = new Map<string, any>();
        const receivedReviewByReq = new Map<string, any>();

        for (const rev of relatedReviews as any[]) {
            const reqIdStr = rev.requestId?.toString();
            if (!reqIdStr) continue;
            const reviewerIdStr = rev.reviewerId?._id?.toString() || rev.reviewerId?.toString();
            if (reviewerIdStr === user.id) {
                myReviewByReq.set(reqIdStr, rev);
            } else {
                receivedReviewByReq.set(reqIdStr, rev);
            }
        }

        // Fetch donor data
        const myListings = await FoodListing.find({ donorId: user.id })
            .sort({ createdAt: -1 })
            .lean();
        const myListingIds = myListings.map((l: any) => l._id);

        const rawIncomingRequests = await FoodRequest.find({ listingId: { $in: myListingIds } })
            .populate('recipientId', 'name email role avgRating reviewCount isVerified organizationName phone')
            .populate('listingId', 'title category quantity expiryDate status imageUrls pickupWindow')
            .sort({ createdAt: -1 })
            .lean();

        const incomingRequests = rawIncomingRequests.map((r: any) => {
            const idStr = r._id.toString();
            const myReview = myReviewByReq.get(idStr) || null;
            const receivedReview = receivedReviewByReq.get(idStr) || null;
            return {
                ...r,
                hasReviewed: Boolean(myReview),
                myReview,
                receivedReview,
            };
        });

        // Fetch recipient requests
        const rawMyRequests = await FoodRequest.find({ recipientId: user.id })
            .populate({
                path: 'listingId',
                populate: {
                    path: 'donorId',
                    select: 'name email role avgRating reviewCount isVerified organizationName phone',
                },
            })
            .sort({ createdAt: -1 })
            .lean();

        const myRequests = rawMyRequests.map((r: any) => {
            const idStr = r._id.toString();
            const myReview = myReviewByReq.get(idStr) || null;
            const receivedReview = receivedReviewByReq.get(idStr) || null;
            return {
                ...r,
                hasReviewed: Boolean(myReview),
                myReview,
                receivedReview,
            };
        });

        // Compute personal environmental impact metrics
        let rescuedKg = 0;
        for (const l of myListings) {
            if (l.status === 'PICKED_UP') {
                rescuedKg += parseWeightKg(l.quantity, l.estimatedWeightKg);
            }
        }
        for (const r of myRequests) {
            if (r.status === 'COMPLETED' && r.listingId) {
                rescuedKg += parseWeightKg(r.listingId.quantity, r.listingId.estimatedWeightKg);
            }
        }
        rescuedKg = Math.round(rescuedKg * 10) / 10;

        return NextResponse.json({
            myListings,
            incomingRequests,
            myRequests,
            personalImpact: {
                rescuedKg,
                mealsProvided: Math.round(rescuedKg * 2.2),
                carbonOffsetKg: Math.round(rescuedKg * 2.5 * 10) / 10,
                completedDonations: myListings.filter((l: any) => l.status === 'PICKED_UP').length,
                completedPickups: myRequests.filter((r: any) => r.status === 'COMPLETED').length,
            },
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
