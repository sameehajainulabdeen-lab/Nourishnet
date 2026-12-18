import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import FoodListing from '@/models/FoodListing';
import FoodRequest from '@/models/FoodRequest';
import { verifyToken } from '@/lib/auth';
import { parseWeightKg } from '@/lib/ai';

// GET /api/users/profile - Fetch current user profile with operational & environmental metrics
export async function GET(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const profile = await User.findById(user.id).select('-passwordHash');
        if (!profile) {
            return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
        }

        const [totalListings, completedListings, totalRequests, completedRequests] = await Promise.all([
            FoodListing.countDocuments({ donorId: user.id }),
            FoodListing.find({ donorId: user.id, status: 'PICKED_UP' }).select('quantity estimatedWeightKg').lean(),
            FoodRequest.countDocuments({ recipientId: user.id }),
            FoodRequest.countDocuments({ recipientId: user.id, status: 'COMPLETED' }),
        ]);

        let donatedKg = 0;
        for (const l of completedListings) {
            donatedKg += parseWeightKg(l.quantity, l.estimatedWeightKg);
        }
        donatedKg = Math.round(donatedKg * 10) / 10;

        return NextResponse.json({
            user: profile,
            stats: {
                totalListings,
                completedDonations: completedListings.length,
                totalRequests,
                completedRequests,
                donatedKg,
                mealsProvided: Math.round(donatedKg * 2.2),
                carbonOffsetKg: Math.round(donatedKg * 2.5 * 10) / 10,
                avgRating: profile.avgRating || 0,
                reviewCount: profile.reviewCount || 0,
            },
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

// PUT /api/users/profile - Update authenticated user profile information
export async function PUT(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { name, phone, address, bio, organizationName, taxIdOrLicense, avatarUrl } = body;

        const updateFields: Record<string, any> = {};
        if (name && name.trim()) updateFields.name = name.trim();
        if (phone !== undefined) updateFields.phone = phone;
        if (bio !== undefined) updateFields.bio = bio;
        if (organizationName !== undefined) updateFields.organizationName = organizationName;
        if (taxIdOrLicense !== undefined) updateFields.taxIdOrLicense = taxIdOrLicense;
        if (avatarUrl !== undefined) updateFields.avatarUrl = avatarUrl;

        if (address !== undefined) {
            if (typeof address === 'string') {
                updateFields.address = {
                    line1: address,
                    city: '',
                    state: '',
                    postalCode: '',
                    country: '',
                };
            } else if (typeof address === 'object' && address !== null) {
                updateFields.address = {
                    line1: address.line1 || '',
                    city: address.city || '',
                    state: address.state || '',
                    postalCode: address.postalCode || '',
                    country: address.country || '',
                };
            }
        }

        const updatedUser = await User.findByIdAndUpdate(
            user.id,
            { $set: updateFields },
            { new: true, runValidators: true }
        ).select('-passwordHash');

        return NextResponse.json({
            message: 'Profile updated successfully',
            user: updatedUser,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
