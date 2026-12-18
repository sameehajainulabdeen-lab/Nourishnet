import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import FoodListing from '@/models/FoodListing';
import FoodRequest from '@/models/FoodRequest';
import ReviewRating from '@/models/ReviewRating';
import { verifyToken } from '@/lib/auth';
import { parseWeightKg } from '@/lib/ai';

export async function GET(req: Request) {
    try {
        await dbConnect();
        const admin = verifyToken(req);
        if (!admin || admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
        }

        const [
            totalUsers,
            individuals,
            businesses,
            ngos,
            verifiedUsers,
            totalListings,
            availableListings,
            reservedListings,
            pickedUpListings,
            expiredListings,
            totalRequests,
            pendingRequests,
            acceptedRequests,
            completedRequests,
            pickedUpItems,
            totalReviews,
            avgRatingAgg,
        ] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ role: 'INDIVIDUAL' }),
            User.countDocuments({ role: 'BUSINESS' }),
            User.countDocuments({ role: 'NGO' }),
            User.countDocuments({ isVerified: true }),
            FoodListing.countDocuments(),
            FoodListing.countDocuments({ status: 'AVAILABLE' }),
            FoodListing.countDocuments({ status: 'RESERVED' }),
            FoodListing.countDocuments({ status: 'PICKED_UP' }),
            FoodListing.countDocuments({ status: 'EXPIRED' }),
            FoodRequest.countDocuments(),
            FoodRequest.countDocuments({ status: 'PENDING' }),
            FoodRequest.countDocuments({ status: 'ACCEPTED' }),
            FoodRequest.countDocuments({ status: 'COMPLETED' }),
            FoodListing.find({ status: 'PICKED_UP' }).select('quantity estimatedWeightKg').lean(),
            ReviewRating.countDocuments(),
            ReviewRating.aggregate([{ $group: { _id: null, avg: { $avg: '$rating' } } }]),
        ]);

        let foodSavedKg = 0;
        for (const item of pickedUpItems) {
            foodSavedKg += parseWeightKg(item.quantity, item.estimatedWeightKg);
        }

        foodSavedKg = Math.round(foodSavedKg * 10) / 10;
        const mealsProvided = Math.round(foodSavedKg * 2.2);
        const carbonOffsetKg = Math.round(foodSavedKg * 2.5 * 10) / 10;
        const platformAvgRating = avgRatingAgg.length > 0 ? Math.round(avgRatingAgg[0].avg * 10) / 10 : 0;

        return NextResponse.json({
            metrics: {
                users: {
                    total: totalUsers,
                    individuals,
                    businesses,
                    ngos,
                    verified: verifiedUsers,
                },
                listings: {
                    total: totalListings,
                    available: availableListings,
                    reserved: reservedListings,
                    pickedUp: pickedUpListings,
                    expired: expiredListings,
                },
                requests: {
                    total: totalRequests,
                    pending: pendingRequests,
                    accepted: acceptedRequests,
                    completed: completedRequests,
                },
                impact: {
                    foodSavedKg,
                    mealsProvided,
                    carbonOffsetKg,
                },
                trust: {
                    totalReviews,
                    platformAvgRating,
                },
            },
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
