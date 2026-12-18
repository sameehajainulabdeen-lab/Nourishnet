import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { dispatchNotification } from '@/lib/notify';
import { emitGlobal } from '@/lib/socket';

function maskEmail(email: string = ''): string {
    const parts = email.split('@');
    if (parts.length !== 2) return '***';
    const [local, domain] = parts;
    const prefix = local.slice(0, Math.min(2, local.length));
    return `${prefix}***@${domain}`;
}

// GET /api/admin/users - Returns ONLY essential operational governance fields (no raw PII like phone, full street address, or raw license IDs)
export async function GET(req: Request) {
    try {
        await dbConnect();
        const admin = verifyToken(req);
        if (!admin || admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const role = searchParams.get('role');
        const search = searchParams.get('search');

        const query: any = {};
        if (role && role !== 'ALL') query.role = role;
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { organizationName: { $regex: search, $options: 'i' } },
            ];
        }

        const users = await User.find(query)
            .select('_id name email role organizationName taxIdOrLicense address.city isVerified avgRating reviewCount createdAt')
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();

        // Sanitize payload: expose masked identifier & boolean verification readiness instead of private PII
        const sanitized = users.map((u: any) => ({
            _id: u._id,
            name: u.name,
            maskedContact: maskEmail(u.email),
            role: u.role,
            organizationName: u.organizationName || '',
            hasLicenseOnFile: Boolean(u.taxIdOrLicense && u.taxIdOrLicense.trim().length > 0),
            city: u.address?.city || 'Unspecified',
            isVerified: Boolean(u.isVerified),
            avgRating: u.avgRating || 0,
            reviewCount: u.reviewCount || 0,
            createdAt: u.createdAt,
        }));

        return NextResponse.json(sanitized);
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

// PATCH /api/admin/users - Update partner verification status or role
export async function PATCH(req: Request) {
    try {
        await dbConnect();
        const admin = verifyToken(req);
        if (!admin || admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
        }

        const body = await req.json();
        const { userId, isVerified, role } = body;

        if (!userId) {
            return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
        }

        const updateFields: any = {};
        if (typeof isVerified === 'boolean') updateFields.isVerified = isVerified;
        if (role && ['INDIVIDUAL', 'BUSINESS', 'NGO', 'ADMIN'].includes(role)) updateFields.role = role;

        const updated = await User.findByIdAndUpdate(
            userId,
            { $set: updateFields },
            { new: true }
        ).select('_id name role organizationName isVerified avgRating reviewCount');

        if (typeof isVerified === 'boolean' && updated) {
            await dispatchNotification({
                recipientId: updated._id,
                senderId: admin.id,
                title: isVerified ? 'Partner Account Verified!' : 'Verification Status Updated',
                message: isVerified
                    ? 'Congratulations! An administrator verified your NourishNet account. Your Verified Partner badge is now live.'
                    : 'Your partner verification badge status has been updated by an administrator.',
                type: 'ACCOUNT_VERIFIED',
                link: '/profile',
            });
            emitGlobal('impact:updated', { action: 'USER_VERIFIED' });
        }

        return NextResponse.json({
            message: 'User updated successfully',
            user: updated,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}

// DELETE /api/admin/users - Delete or ban a user
export async function DELETE(req: Request) {
    try {
        await dbConnect();
        const admin = verifyToken(req);
        if (!admin || admin.role !== 'ADMIN') {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
        }

        const { searchParams } = new URL(req.url);
        const userId = searchParams.get('userId');

        if (!userId) {
            return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
        }

        if (userId === admin.id) {
            return NextResponse.json({ error: 'Cannot delete own admin account' }, { status: 400 });
        }

        await User.findByIdAndDelete(userId);
        emitGlobal('impact:updated', { action: 'USER_DELETED' });

        return NextResponse.json({ message: 'User deleted successfully' });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
