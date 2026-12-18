import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import FoodListing from '@/models/FoodListing';
import FoodRequest from '@/models/FoodRequest';
import ReviewRating from '@/models/ReviewRating';
import { parseWeightKg } from '@/lib/ai';

// GET /api/impact - Public live platform metrics & active surplus feed for home page
export async function GET() {
    try {
        await dbConnect();

        // Automatically expire stale AVAILABLE listings so public impact & feeds stay accurate
        await FoodListing.updateMany(
            { status: 'AVAILABLE', expiryDate: { $lt: new Date() } },
            { $set: { status: 'EXPIRED' } }
        );

        const [
            totalUsers,
            verifiedPartners,
            availableListingsCount,
            completedDonationsCount,
            completedRequestsCount,
            totalReviews,
            pickedUpItems,
            ratingAgg,
            recentListings,
        ] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ isVerified: true }),
            FoodListing.countDocuments({ status: 'AVAILABLE' }),
            FoodListing.countDocuments({ status: 'PICKED_UP' }),
            FoodRequest.countDocuments({ status: 'COMPLETED' }),
            ReviewRating.countDocuments(),
            FoodListing.find({ status: 'PICKED_UP' }).select('quantity estimatedWeightKg category').lean(),
            ReviewRating.aggregate([{ $group: { _id: null, avg: { $avg: '$rating' } } }]),
            FoodListing.find({ status: 'AVAILABLE' })
                .populate('donorId', 'name role address isVerified avgRating organizationName')
                .sort({ createdAt: -1 })
                .limit(6)
                .lean(),
        ]);

        let foodSavedKg = 0;
        const categoryCounts: Record<string, number> = {};
        for (const item of pickedUpItems) {
            foodSavedKg += parseWeightKg(item.quantity, item.estimatedWeightKg);
            const cat = item.category || 'OTHER';
            categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
        }

        foodSavedKg = Math.round(foodSavedKg * 10) / 10;
        const mealsProvided = Math.round(foodSavedKg * 2.2);
        const carbonOffsetKg = Math.round(foodSavedKg * 2.5 * 10) / 10;
        const avgTrustRating = ratingAgg.length > 0 ? Math.round(ratingAgg[0].avg * 10) / 10 : 0;

        return NextResponse.json({
            stats: {
                totalUsers,
                verifiedPartners,
                availableListingsCount,
                completedDonationsCount,
                completedRequestsCount,
                totalReviews,
                avgTrustRating,
                foodSavedKg,
                mealsProvided,
                carbonOffsetKg,
                categoryCounts,
            },
            recentListings,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
