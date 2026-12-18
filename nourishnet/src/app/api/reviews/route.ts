import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import ReviewRating from '@/models/ReviewRating';
import FoodRequest from '@/models/FoodRequest';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { dispatchNotification } from '@/lib/notify';
import { emitGlobal } from '@/lib/socket';

// GET /api/reviews - Fetch reviews for a specific user or check request review status
export async function GET(req: Request) {
    try {
        await dbConnect();
        const { searchParams } = new URL(req.url);
        const userId = searchParams.get('userId');
        const requestId = searchParams.get('requestId');

        if (requestId) {
            const user = verifyToken(req);
            const query: any = { requestId };
            if (user) query.reviewerId = user.id;

            const existingReview = await ReviewRating.findOne(query);
            return NextResponse.json({
                hasReviewed: !!existingReview,
                review: existingReview,
            });
        }

        if (userId) {
            const reviews = await ReviewRating.find({ revieweeId: userId })
                .populate('reviewerId', 'name role avatarUrl')
                .populate('listingId', 'title')
                .sort({ createdAt: -1 });

            return NextResponse.json(reviews);
        }

        return NextResponse.json({ error: 'Missing userId or requestId parameter' }, { status: 400 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

// POST /api/reviews - Submit 1-5 star review following pickup completion
export async function POST(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized: login required to submit a review' }, { status: 401 });
        }

        const body = await req.json();
        const { requestId, rating, comment } = body;

        if (!requestId || !rating || !comment || !comment.trim()) {
            return NextResponse.json({ error: 'Missing required fields: requestId, rating, and comment' }, { status: 400 });
        }

        const numericRating = Number(rating);
        if (isNaN(numericRating) || numericRating < 1 || numericRating > 5) {
            return NextResponse.json({ error: 'Rating must be an integer between 1 and 5' }, { status: 400 });
        }

        const request = await FoodRequest.findById(requestId).populate('listingId');
        if (!request) {
            return NextResponse.json({ error: 'Food request not found' }, { status: 404 });
        }

        if (request.status !== 'COMPLETED') {
            return NextResponse.json(
                { error: 'Reviews can only be submitted after the food pickup has been confirmed as COMPLETED' },
                { status: 400 }
            );
        }

        const listing = request.listingId as any;
        const isDonor = listing.donorId.toString() === user.id;
        const isRecipient = request.recipientId.toString() === user.id;

        if (!isDonor && !isRecipient) {
            return NextResponse.json({ error: 'Not authorized to review this transaction' }, { status: 403 });
        }

        const roleOfReviewer = isDonor ? 'DONOR' : 'RECIPIENT';
        const revieweeId = isDonor ? request.recipientId : listing.donorId;

        const existing = await ReviewRating.findOne({ requestId, reviewerId: user.id });
        if (existing) {
            return NextResponse.json({ error: 'You have already submitted a review for this transaction' }, { status: 400 });
        }

        const review = await ReviewRating.create({
            reviewerId: user.id,
            revieweeId,
            listingId: listing._id,
            requestId,
            rating: numericRating,
            comment: comment.trim(),
            roleOfReviewer,
        });

        // Recalculate target user's avgRating & reviewCount via MongoDB Aggregation
        const stats = await ReviewRating.aggregate([
            { $match: { revieweeId: new mongoose.Types.ObjectId(revieweeId) } },
            { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
        ]);

        const avgRating = stats.length > 0 ? Math.round(stats[0].avg * 10) / 10 : numericRating;
        const reviewCount = stats.length > 0 ? stats[0].count : 1;

        await User.findByIdAndUpdate(revieweeId, { avgRating, reviewCount });

        await dispatchNotification({
            recipientId: revieweeId,
            senderId: user.id,
            title: 'New Community Trust Review Received!',
            message: `You received a ${numericRating}-star review for "${listing.title}": "${comment.trim().substring(0, 70)}"`,
            type: 'NEW_REVIEW',
            link: '/profile',
        });

        emitGlobal('impact:updated', { action: 'REVIEW_ADDED' });

        return NextResponse.json(
            {
                message: 'Review successfully submitted! Thank you for fostering trust in NourishNet.',
                review,
                updatedAvgRating: avgRating,
                reviewCount,
            },
            { status: 201 }
        );
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
