import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import FoodListing from '@/models/FoodListing';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { parseWeightKg } from '@/lib/ai';
import { emitGlobal } from '@/lib/socket';
import { dispatchBulkNotifications, dispatchNotification } from '@/lib/notify';

export async function POST(req: Request) {
    try {
        await dbConnect();
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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

        if (!title || !quantity || !expiryDate) {
            return NextResponse.json({ error: 'Title, quantity, and expiryDate are required' }, { status: 400 });
        }

        const computedWeight = parseWeightKg(quantity, estimatedWeightKg ? Number(estimatedWeightKg) : undefined);

        const listing = await FoodListing.create({
            title: title.trim(),
            description: description?.trim() || '',
            category: category || 'OTHER',
            dietaryTags: Array.isArray(dietaryTags) ? dietaryTags : [],
            quantity: quantity.trim(),
            estimatedWeightKg: computedWeight,
            pickupWindow: pickupWindow?.trim() || '',
            aiSafetyNotes: aiSafetyNotes?.trim() || '',
            expiryDate: new Date(expiryDate),
            pickupLocation: pickupLocation || { type: 'Point', coordinates: [0, 0] },
            imageUrls: Array.isArray(imageUrls) ? imageUrls : [],
            donorId: user.id,
        });

        const donor = await User.findById(user.id).select('name organizationName').lean();
        const donorLabel = donor?.organizationName || donor?.name || 'A community donor';

        // Notify donor (confirmation) + broadcast NEW_LISTING alert to active community recipients/NGOs
        await dispatchNotification({
            recipientId: user.id,
            title: 'Food Donation Published!',
            message: `Your listing "${listing.title}" (${listing.quantity}) is now live for nearby recipients.`,
            type: 'NEW_LISTING',
            link: `/listings/${listing._id}`,
        });

        const communityUsers = await User.find({
            _id: { $ne: user.id },
            role: { $in: ['NGO', 'INDIVIDUAL', 'BUSINESS'] },
        })
            .select('_id')
            .limit(50)
            .lean();

        if (communityUsers.length > 0) {
            await dispatchBulkNotifications(
                communityUsers.map((u: any) => u._id),
                {
                    senderId: user.id,
                    title: 'New Surplus Food Available!',
                    message: `${donorLabel} posted "${listing.title}" (${listing.quantity}). Request before it is claimed!`,
                    type: 'NEW_LISTING',
                    link: `/listings/${listing._id}`,
                }
            );
        }

        const populated = await FoodListing.findById(listing._id)
            .populate('donorId', 'name email role address phone avgRating reviewCount isVerified organizationName');

        emitGlobal('listing:updated', { action: 'CREATED', listingId: listing._id });
        emitGlobal('impact:updated', { action: 'LISTING_CREATED' });

        return NextResponse.json(populated || listing, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

export async function GET(req: Request) {
    try {
        await dbConnect();

        // Automatically expire listings whose expiryDate is in the past
        await FoodListing.updateMany(
            { status: 'AVAILABLE', expiryDate: { $lt: new Date() } },
            { $set: { status: 'EXPIRED' } }
        );

        const { searchParams } = new URL(req.url);
        const status = searchParams.get('status') || 'AVAILABLE';
        const q = searchParams.get('q');
        const category = searchParams.get('category');
        const dietary = searchParams.get('dietary');
        const lat = searchParams.get('lat');
        const lng = searchParams.get('lng');
        const radius = searchParams.get('radius');

        const query: any = {};

        if (status !== 'ALL') {
            query.status = status;
        }

        if (category && category !== 'ALL') {
            query.category = category;
        }

        if (dietary && dietary !== 'ALL') {
            query.dietaryTags = dietary;
        }

        if (q && q.trim()) {
            const regex = new RegExp(q.trim(), 'i');
            query.$or = [{ title: regex }, { description: regex }];
        }

        if (lat && lng) {
            const parsedLat = parseFloat(lat);
            const parsedLng = parseFloat(lng);
            if (!isNaN(parsedLat) && !isNaN(parsedLng)) {
                const maxDistanceMeters = (parseFloat(radius || '15') || 15) * 1000;
                query['pickupLocation.coordinates'] = {
                    $near: {
                        $geometry: {
                            type: 'Point',
                            coordinates: [parsedLng, parsedLat],
                        },
                        $maxDistance: maxDistanceMeters,
                    },
                };
            }
        }

        const listings = await FoodListing.find(query)
            .populate('donorId', 'name email role address phone avgRating reviewCount isVerified organizationName')
            .sort({ createdAt: -1 });

        return NextResponse.json(listings);
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
