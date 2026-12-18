import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import FoodListing from '@/models/FoodListing';
import { verifyToken } from '@/lib/auth';
import { scoreListingMatch } from '@/lib/ai';

// GET /api/ai/recommendations - Real-time AI matching ranked by urgency, distance, trust, and role capacity
export async function GET(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);

        const { searchParams } = new URL(req.url);
        const latParam = searchParams.get('lat');
        const lngParam = searchParams.get('lng');
        const parsedLat = latParam ? parseFloat(latParam) : null;
        const parsedLng = lngParam ? parseFloat(lngParam) : null;

        // Clean expired listings before scoring
        await FoodListing.updateMany(
            { status: 'AVAILABLE', expiryDate: { $lt: new Date() } },
            { $set: { status: 'EXPIRED' } }
        );

        const query: any = { status: 'AVAILABLE' };
        // Exclude caller's own donations from recommendations
        if (user?.id) {
            query.donorId = { $ne: user.id };
        }

        const availableListings = await FoodListing.find(query)
            .populate('donorId', 'name role address isVerified avgRating reviewCount organizationName')
            .lean();

        const scored = availableListings
            .map((listing) => {
                const match = scoreListingMatch(listing, {
                    lat: parsedLat && !isNaN(parsedLat) ? parsedLat : null,
                    lng: parsedLng && !isNaN(parsedLng) ? parsedLng : null,
                    userRole: user?.role || 'INDIVIDUAL',
                });
                return {
                    ...listing,
                    aiMatch: match,
                };
            })
            .sort((a, b) => b.aiMatch.matchScore - a.aiMatch.matchScore)
            .slice(0, 6);

        return NextResponse.json({
            recommendations: scored,
            hasLocationContext: Boolean(parsedLat && parsedLng),
            roleContext: user?.role || 'GUEST',
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
