import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import { emitGlobal } from '@/lib/socket';
import { dispatchBulkNotifications, dispatchNotification } from '@/lib/notify';

export async function POST(req: Request) {
    try {
        await dbConnect();
        const { name, email, password, role, address, phone, organizationName, taxIdOrLicense, bio } = await req.json();

        if (!email || !password || !name) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
        if (existingUser) {
            return NextResponse.json({ error: 'User already exists' }, { status: 400 });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const safeRole = ['INDIVIDUAL', 'BUSINESS', 'NGO'].includes(role) ? role : 'INDIVIDUAL';

        const user = await User.create({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            passwordHash,
            role: safeRole,
            address,
            phone,
            organizationName: organizationName?.trim() || '',
            taxIdOrLicense: taxIdOrLicense?.trim() || '',
            bio: bio?.trim() || '',
        });

        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '7d' }
        );

        // Welcome notification to new user
        await dispatchNotification({
            recipientId: user._id,
            title: 'Welcome to NourishNet!',
            message: `Hi ${user.name}, your account is ready! Browse nearby surplus food or share a donation anytime.`,
            type: 'SYSTEM_ALERT',
            link: '/listings',
        });

        // Alert admins when a Business or NGO registers needing partner verification
        if (safeRole === 'BUSINESS' || safeRole === 'NGO') {
            const admins = await User.find({ role: 'ADMIN' }).select('_id').lean();
            if (admins.length > 0) {
                await dispatchBulkNotifications(
                    admins.map((a: any) => a._id),
                    {
                        senderId: user._id,
                        title: `New ${safeRole} Partner Registered`,
                        message: `${user.organizationName || user.name} (${user.email}) registered and awaits credential review.`,
                        type: 'ACCOUNT_VERIFIED',
                        link: '/admin',
                    }
                );
            }
        }

        const userObj = user.toObject();
        const { passwordHash: _ph, ...userWithoutPass } = userObj;

        emitGlobal('impact:updated', { type: 'USER_REGISTERED' });

        return NextResponse.json({ token, user: userWithoutPass }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
    }
}
