import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import FoodListing from '@/models/FoodListing';
import FoodRequest from '@/models/FoodRequest';
import ReviewRating from '@/models/ReviewRating';
import { parseWeightKg } from '@/lib/ai';

// GET /api/ai/insights - Real-time AI operational & environmental insights generated directly from live DB collections
export async function GET() {
    try {
        await dbConnect();

        const [
            totalListings,
            availableListings,
            reservedListings,
            pickedUpListings,
            expiredListings,
            totalRequests,
            pendingRequests,
            completedRequests,
            unverifiedPartners,
            allPickedUp,
            categoryAgg,
            urgentCount,
            reviewsCount,
        ] = await Promise.all([
            FoodListing.countDocuments(),
            FoodListing.countDocuments({ status: 'AVAILABLE' }),
            FoodListing.countDocuments({ status: 'RESERVED' }),
            FoodListing.countDocuments({ status: 'PICKED_UP' }),
            FoodListing.countDocuments({ status: 'EXPIRED' }),
            FoodRequest.countDocuments(),
            FoodRequest.countDocuments({ status: 'PENDING' }),
            FoodRequest.countDocuments({ status: 'COMPLETED' }),
            User.countDocuments({ role: { $in: ['BUSINESS', 'NGO'] }, isVerified: false }),
            FoodListing.find({ status: 'PICKED_UP' }).select('quantity estimatedWeightKg').lean(),
            FoodListing.aggregate([
                { $group: { _id: '$category', count: { $sum: 1 } } },
                { $sort: { count: -1 } },
            ]),
            FoodListing.countDocuments({
                status: 'AVAILABLE',
                expiryDate: {
                    $gte: new Date(),
                    $lte: new Date(Date.now() + 24 * 3600 * 1000),
                },
            }),
            ReviewRating.countDocuments(),
        ]);

        let savedKg = 0;
        for (const item of allPickedUp) {
            savedKg += parseWeightKg(item.quantity, item.estimatedWeightKg);
        }
        savedKg = Math.round(savedKg * 10) / 10;

        const fulfillmentRate = totalListings > 0 ? Math.round(((pickedUpListings + reservedListings) / totalListings) * 100) : 0;
        const spoilageRate = totalListings > 0 ? Math.round((expiredListings / totalListings) * 100) : 0;
        const topCategory = categoryAgg[0]?._id || 'NONE';

        const insights: Array<{ severity: 'success' | 'warning' | 'info'; title: string; detail: string }> = [];

        if (urgentCount > 0) {
            insights.push({
                severity: 'warning',
                title: `${urgentCount} Urgent Rescue Window${urgentCount > 1 ? 's' : ''}`,
                detail: `${urgentCount} active food listing${urgentCount > 1 ? 's' : ''} will expire within 24 hours. Highlighting in AI Smart Matches for nearby NGOs.`,
            });
        }

        if (pendingRequests > 0) {
            insights.push({
                severity: 'info',
                title: `${pendingRequests} Pending Requisition${pendingRequests > 1 ? 's' : ''} Awaiting Donor Review`,
                detail: `Donors have ${pendingRequests} open request${pendingRequests > 1 ? 's' : ''} to approve to keep rescue turnaround fast.`,
            });
        }

        if (unverifiedPartners > 0) {
            insights.push({
                severity: 'warning',
                title: `${unverifiedPartners} Organization${unverifiedPartners > 1 ? 's' : ''} Pending Verification`,
                detail: `Review Business/NGO licenses in the Admin User tab to unlock verified community trust badges.`,
            });
        }

        if (pickedUpListings > 0) {
            insights.push({
                severity: 'success',
                title: `${fulfillmentRate}% Redistribution Efficiency`,
                detail: `${savedKg} kg of surplus food rescued (${Math.round(savedKg * 2.2)} meals served), preventing ${Math.round(savedKg * 2.5 * 10) / 10} kg CO2e landfill emissions.`,
            });
        } else {
            insights.push({
                severity: 'info',
                title: 'Network Ready for Surplus Redistribution',
                detail: `${availableListings} active listing${availableListings === 1 ? '' : 's'} live across the community with real-time Socket.IO alerts active.`,
            });
        }

        return NextResponse.json({
            summary: {
                fulfillmentRate,
                spoilageRate,
                topCategory,
                urgentCount,
                unverifiedPartners,
                pendingRequests,
                completedRequests,
                reviewsCount,
                categoryBreakdown: categoryAgg.map((c: any) => ({
                    category: c._id || 'OTHER',
                    count: c.count,
                })),
            },
            insights,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
