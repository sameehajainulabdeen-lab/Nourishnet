import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import FoodListing from '@/models/FoodListing';
import ReviewRating from '@/models/ReviewRating';

export async function GET(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        await dbConnect();
        const { id } = await params;

        const user = await User.findById(id).select('-passwordHash');
        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 });
        }

        // Get completed listing donations count
        const completedDonations = await FoodListing.countDocuments({
            donorId: id,
            status: 'PICKED_UP'
        });

        // Get recent reviews received by this user
        const reviews = await ReviewRating.find({ revieweeId: id })
            .populate('reviewerId', 'name role avgRating')
            .populate('listingId', 'title')
            .sort({ createdAt: -1 })
            .limit(20);

        return NextResponse.json({
            user,
            completedDonations,
            reviews
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
