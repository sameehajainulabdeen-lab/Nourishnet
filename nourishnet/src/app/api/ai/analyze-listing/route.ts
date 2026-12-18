import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { analyzeListingWithAI } from '@/lib/ai';

// POST /api/ai/analyze-listing - Auto-classify surplus food, estimate meals/weight, and generate safety notes
export async function POST(req: Request) {
    try {
        const user = verifyToken(req);
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await req.json();
        const { title, description, quantity } = body;

        if (!title || !title.trim()) {
            return NextResponse.json({ error: 'Please enter a food title first for AI analysis' }, { status: 400 });
        }

        const analysis = await analyzeListingWithAI({ title, description, quantity });
        return NextResponse.json(analysis);
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'AI analysis failed' }, { status: 500 });
    }
}
