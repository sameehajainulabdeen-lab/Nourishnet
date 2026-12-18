import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';

// Helper to verify token
const verifyToken = (req: Request) => {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    try {
        return jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
    } catch (error) {
        return null;
    }
};

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export async function POST(req: Request) {
    try {
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized: login required to upload images' }, { status: 401 });
        }

        const formData = await req.formData();
        const file = formData.get('file') as File | null;

        if (!file) {
            return NextResponse.json({ error: 'No image file uploaded' }, { status: 400 });
        }

        if (!ALLOWED_MIME_TYPES.includes(file.type)) {
            return NextResponse.json({
                error: `Invalid file format: ${file.type}. Allowed formats are JPEG, PNG, WEBP, and GIF.`
            }, { status: 400 });
        }

        if (file.size > MAX_FILE_SIZE) {
            return NextResponse.json({
                error: `File exceeds maximum limit of 5MB (Uploaded: ${(file.size / (1024 * 1024)).toFixed(2)} MB)`
            }, { status: 400 });
        }

        // Determine destination directory
        const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'listings');
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }

        // Generate unique filename
        const ext = path.extname(file.name) || `.${file.type.split('/')[1] || 'jpg'}`;
        const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        const sanitizedFilename = `food_${uniqueSuffix}${ext}`;
        const targetPath = path.join(uploadDir, sanitizedFilename);

        // Convert arrayBuffer to Node Buffer and persist
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        await fs.promises.writeFile(targetPath, buffer);

        const publicUrl = `/uploads/listings/${sanitizedFilename}`;

        return NextResponse.json({
            message: 'Image uploaded successfully',
            url: publicUrl,
            filename: sanitizedFilename,
            size: file.size
        }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Server error uploading image' }, { status: 500 });
    }
}
