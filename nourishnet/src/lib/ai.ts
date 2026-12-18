import type { FoodCategory } from '@/models/FoodListing';

export function parseWeightKg(quantity: string = '', fallbackWeightKg?: number): number {
    if (typeof fallbackWeightKg === 'number' && fallbackWeightKg > 0) {
        return Math.round(fallbackWeightKg * 10) / 10;
    }
    const raw = quantity.trim().toLowerCase();
    if (!raw) return 2.5;

    const match = raw.match(/([\d.]+)/);
    if (!match) return 2.5;

    const val = parseFloat(match[1]);
    if (isNaN(val) || val <= 0) return 2.5;

    if (raw.includes('kg') || raw.includes('kilogram') || raw.includes('kilo')) {
        return Math.round(val * 10) / 10;
    }
    if (raw.includes('lb') || raw.includes('pound')) {
        return Math.round(val * 0.4536 * 10) / 10;
    }
    if (raw.includes('gram') || /\dg\b/.test(raw) || raw.endsWith('g')) {
        return Math.max(0.1, Math.round((val / 1000) * 10) / 10);
    }
    if (raw.includes('meal') || raw.includes('box') || raw.includes('pack') || raw.includes('tray') || raw.includes('portion')) {
        return Math.round(val * 0.45 * 10) / 10;
    }
    if (raw.includes('loaf') || raw.includes('loaves') || raw.includes('bread')) {
        return Math.round(val * 0.5 * 10) / 10;
    }
    if (raw.includes('liter') || raw.includes('litre') || /\dl\b/.test(raw)) {
        return Math.round(val * 1.0 * 10) / 10;
    }
    return Math.round(Math.min(val, 250) * 10) / 10;
}

export function calculateHaversineKm(coords1: number[], coords2: number[]): number | null {
    if (!coords1 || !coords2 || coords1.length < 2 || coords2.length < 2) return null;
    const [lng1, lat1] = coords1;
    const [lng2, lat2] = coords2;
    if ((lng1 === 0 && lat1 === 0) || (lng2 === 0 && lat2 === 0)) return null;

    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10;
}

export interface ListingAnalysisResult {
    category: FoodCategory;
    dietaryTags: string[];
    estimatedWeightKg: number;
    estimatedMeals: number;
    estimatedCo2Kg: number;
    recommendedExpiryHours: number;
    suggestedExpiryDate: string;
    safetyGuidance: string;
    polishedDescription: string;
    engine: string;
}

const CATEGORY_RULES: Array<{ category: FoodCategory; keywords: string[]; expiryHours: number; safety: string }> = [
    {
        category: 'COOKED_MEALS',
        keywords: ['curry', 'biryani', 'pasta', 'soup', 'cooked', 'meal', 'hot', 'lunch', 'dinner', 'stew', 'catering', 'chicken', 'meat', 'rice dish', 'noodle'],
        expiryHours: 12,
        safety: 'Perishable cooked food: maintain hot (>60°C) or refrigerate immediately (<5°C). Best collected and consumed within 12 hours.',
    },
    {
        category: 'BAKERY',
        keywords: ['bread', 'loaf', 'loaves', 'croissant', 'cake', 'pastry', 'pastries', 'muffin', 'bagel', 'bun', 'bakery', 'sourdough', 'donut', 'pie'],
        expiryHours: 48,
        safety: 'Store bakery items in sealed food-grade bags away from moisture. Keep cream-filled pastries refrigerated.',
    },
    {
        category: 'PRODUCE',
        keywords: ['apple', 'banana', 'tomato', 'potato', 'onion', 'vegetable', 'fruit', 'salad', 'greens', 'spinach', 'carrot', 'produce', 'organic', 'mango', 'orange'],
        expiryHours: 72,
        safety: 'Keep fresh produce cool and dry. Inspect for bruising and store leafy greens in breathable cold packaging.',
    },
    {
        category: 'DAIRY',
        keywords: ['milk', 'cheese', 'yogurt', 'butter', 'cream', 'paneer', 'dairy', 'curd'],
        expiryHours: 24,
        safety: 'Strict cold-chain required (<4°C). Verify sealed manufacturer packaging or immediate chilled transport during pickup.',
    },
    {
        category: 'BEVERAGES',
        keywords: ['juice', 'water', 'drink', 'beverage', 'tea', 'coffee', 'smoothie', 'soda', 'bottle'],
        expiryHours: 168,
        safety: 'Verify factory-sealed caps or insulated dispensers for freshly prepared beverages.',
    },
    {
        category: 'PACKAGED',
        keywords: ['canned', 'rice', 'flour', 'pasta dry', 'cereal', 'biscuit', 'packaged', 'grain', 'lentil', 'beans', 'oil', 'sugar', 'snack', 'box'],
        expiryHours: 336,
        safety: 'Dry/canned goods: ensure outer packaging is intact, dry, and well within Printed Best-Before date.',
    },
];

async function tryExternalLLM(prompt: string): Promise<string | null> {
    try {
        if (process.env.GEMINI_API_KEY) {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
                }),
            });
            if (res.ok) {
                const json = await res.json();
                return json?.candidates?.[0]?.content?.parts?.[0]?.text || null;
            }
        }
        if (process.env.OPENAI_API_KEY) {
            const res = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
                },
                body: JSON.stringify({
                    model: 'gpt-4o-mini',
                    response_format: { type: 'json_object' },
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 0.3,
                }),
            });
            if (res.ok) {
                const json = await res.json();
                return json?.choices?.[0]?.message?.content || null;
            }
        }
    } catch (err) {
        console.warn('External LLM unavailable, using NourishNet Smart Engine:', err);
    }
    return null;
}

export async function analyzeListingWithAI(input: {
    title: string;
    description?: string;
    quantity?: string;
}): Promise<ListingAnalysisResult> {
    const title = (input.title || '').trim();
    const description = (input.description || '').trim();
    const quantity = (input.quantity || '').trim();
    const combined = `${title} ${description} ${quantity}`.toLowerCase();

    const estimatedWeightKg = parseWeightKg(quantity);
    const estimatedMeals = Math.max(1, Math.round(estimatedWeightKg * 2.2));
    const estimatedCo2Kg = Math.round(estimatedWeightKg * 2.5 * 10) / 10;

    // Try real LLM first if configured in .env
    const llmPrompt = `Analyze this surplus food donation listing for NourishNet and return strict JSON with keys: category (one of BAKERY, PRODUCE, COOKED_MEALS, DAIRY, PACKAGED, BEVERAGES, OTHER), dietaryTags (array from VEGETARIAN, VEGAN, HALAL, GLUTEN_FREE, DAIRY_FREE, NUT_FREE), recommendedExpiryHours (number), safetyGuidance (concise 1-2 sentences), polishedDescription (clear pickup-ready 2 sentences). Input: Title="${title}", Quantity="${quantity}", Notes="${description}".`;
    const llmRaw = await tryExternalLLM(llmPrompt);
    if (llmRaw) {
        try {
            const parsed = JSON.parse(llmRaw);
            const hours = Number(parsed.recommendedExpiryHours) || 24;
            const suggestedDate = new Date(Date.now() + hours * 3600 * 1000).toISOString().split('T')[0];
            return {
                category: parsed.category || 'OTHER',
                dietaryTags: Array.isArray(parsed.dietaryTags) ? parsed.dietaryTags : [],
                estimatedWeightKg,
                estimatedMeals,
                estimatedCo2Kg,
                recommendedExpiryHours: hours,
                suggestedExpiryDate: suggestedDate,
                safetyGuidance: parsed.safetyGuidance || 'Store hygienically and coordinate prompt pickup.',
                polishedDescription: parsed.polishedDescription || description || `${title} (${quantity || 'surplus portion'}) available for community pickup.`,
                engine: process.env.GEMINI_API_KEY ? 'gemini-2.0-flash' : 'openai-gpt-4o-mini',
            };
        } catch {
            // Fall through to deterministic NLP engine
        }
    }

    // Deterministic NourishNet Smart Domain Engine
    let matchedRule = {
        category: 'OTHER' as FoodCategory,
        expiryHours: 24,
        safety: 'Keep food sealed in clean containers and transfer promptly to maintain freshness and food hygiene.',
    };

    for (const rule of CATEGORY_RULES) {
        if (rule.keywords.some((kw) => combined.includes(kw))) {
            matchedRule = rule;
            break;
        }
    }

    const dietaryTags: string[] = [];
    const hasMeat = /\b(chicken|beef|pork|lamb|mutton|fish|meat|tuna|turkey|bacon|ham)\b/.test(combined);
    const hasDairy = /\b(milk|cheese|butter|cream|yogurt|paneer|curd|whey|dairy)\b/.test(combined);
    const hasEggs = /\b(egg|eggs|mayo|mayonnaise)\b/.test(combined);

    if (combined.includes('halal')) dietaryTags.push('HALAL');
    if (combined.includes('vegan')) {
        dietaryTags.push('VEGAN', 'VEGETARIAN', 'DAIRY_FREE');
    } else if (combined.includes('vegetarian') || matchedRule.category === 'PRODUCE' || (!hasMeat && matchedRule.category === 'BAKERY')) {
        dietaryTags.push('VEGETARIAN');
        if (!hasDairy && !hasEggs && matchedRule.category === 'PRODUCE') {
            dietaryTags.push('VEGAN', 'DAIRY_FREE');
        }
    }
    if (combined.includes('gluten free') || combined.includes('gluten-free') || matchedRule.category === 'PRODUCE' || matchedRule.category === 'BEVERAGES') {
        dietaryTags.push('GLUTEN_FREE');
    }
    if (combined.includes('dairy free') || combined.includes('dairy-free')) {
        dietaryTags.push('DAIRY_FREE');
    }
    if (combined.includes('nut free') || combined.includes('nut-free')) {
        dietaryTags.push('NUT_FREE');
    }

    const suggestedDate = new Date(Date.now() + matchedRule.expiryHours * 3600 * 1000)
        .toISOString()
        .split('T')[0];

    const uniqueTags = Array.from(new Set(dietaryTags));
    const tagSummary = uniqueTags.length > 0 ? ` Dietary profile: ${uniqueTags.join(', ').toLowerCase().replace(/_/g, ' ')}.` : '';
    const polishedDescription = description
        ? `${description.replace(/\s+$/, '')} Quantity available: ${quantity || 'community share'} (~${estimatedMeals} meals).${tagSummary}`
        : `Fresh surplus ${title || 'food donation'} (${quantity || 'community share'}, approx. ${estimatedMeals} nutritious meals) ready for prompt local pickup.${tagSummary}`;

    return {
        category: matchedRule.category,
        dietaryTags: uniqueTags,
        estimatedWeightKg,
        estimatedMeals,
        estimatedCo2Kg,
        recommendedExpiryHours: matchedRule.expiryHours,
        suggestedExpiryDate: suggestedDate,
        safetyGuidance: matchedRule.safety,
        polishedDescription,
        engine: 'nourishnet-smart-engine',
    };
}

export function scoreListingMatch(
    listing: any,
    options: { lat?: number | null; lng?: number | null; userRole?: string }
) {
    let score = 50;
    const reasons: string[] = [];
    const now = Date.now();
    const expiryMs = listing.expiryDate ? new Date(listing.expiryDate).getTime() : now + 48 * 3600 * 1000;
    const hoursLeft = Math.max(0, Math.round((expiryMs - now) / (1000 * 3600)));

    // 1. Spoilage urgency (rescue priority)
    if (hoursLeft <= 12) {
        score += 24;
        reasons.push(`Urgent rescue (${hoursLeft}h left)`);
    } else if (hoursLeft <= 36) {
        score += 15;
        reasons.push(`Best within ${hoursLeft}h`);
    } else {
        score += 6;
    }

    // 2. Geospatial proximity
    let distanceKm: number | null = null;
    if (
        typeof options.lat === 'number' &&
        typeof options.lng === 'number' &&
        listing.pickupLocation?.coordinates
    ) {
        distanceKm = calculateHaversineKm([options.lng, options.lat], listing.pickupLocation.coordinates);
        if (distanceKm !== null) {
            if (distanceKm <= 3) {
                score += 20;
                reasons.push(`${distanceKm} km away (Very Close)`);
            } else if (distanceKm <= 10) {
                score += 12;
                reasons.push(`${distanceKm} km away`);
            } else if (distanceKm <= 25) {
                score += 5;
                reasons.push(`${distanceKm} km away`);
            }
        }
    }

    // 3. Donor trust score & verification
    if (listing.donorId?.isVerified) {
        score += 8;
        reasons.push('Verified Donor');
    }
    if (typeof listing.donorId?.avgRating === 'number' && listing.donorId.avgRating >= 4.5) {
        score += 6;
        reasons.push(`★ ${listing.donorId.avgRating.toFixed(1)} Top Rated`);
    }

    // 4. Role & weight alignment
    const weightKg = parseWeightKg(listing.quantity, listing.estimatedWeightKg);
    if (options.userRole === 'NGO' && weightKg >= 8) {
        score += 10;
        reasons.push(`Bulk batch (${weightKg} kg) ideal for NGO`);
    } else if (options.userRole === 'INDIVIDUAL' && weightKg <= 6) {
        score += 6;
        reasons.push('Household-sized portion');
    }

    if (reasons.length === 0) {
        reasons.push('Fresh community surplus available');
    }

    return {
        matchScore: Math.min(99, Math.max(40, score)),
        distanceKm,
        hoursLeft,
        estimatedMeals: Math.max(1, Math.round(weightKg * 2.2)),
        reasons: reasons.slice(0, 3),
    };
}

export function generateChatSuggestions(params: {
    listingTitle: string;
    status: string;
    isDonor: boolean;
    lastMessage?: string;
}): string[] {
    const { listingTitle, status, isDonor, lastMessage } = params;
    const msgLower = (lastMessage || '').toLowerCase();

    if (isDonor) {
        if (status === 'PENDING') {
            return [
                `Hi! "${listingTitle}" is still available. What time can you collect it?`,
                'Could you share how many people or families this pickup will serve?',
                'Please bring insulated/reusable containers if you are coming for pickup.',
            ];
        }
        if (status === 'ACCEPTED') {
            if (msgLower.includes('way') || msgLower.includes('arrive') || msgLower.includes('eta')) {
                return [
                    'Great! We have packed it safely for you. Ping me once you reach the entrance.',
                    'Understood, see you shortly! Handover spot is right at the main reception.',
                    'Thanks for the update! Let me know when pickup is complete so we can confirm.',
                ];
            }
            return [
                `Your request for "${listingTitle}" is packed and ready. When can you arrive?`,
                'Please let us know 10 minutes before arrival so we can keep the handover smooth.',
                'Once you have collected the food, kindly confirm handover on your dashboard!',
            ];
        }
        return [
            'Thank you for rescuing this food with NourishNet!',
            'Hope everything was fresh and helpful. Feel free to leave a community review!',
            'We appreciate your prompt pickup coordination.',
        ];
    }

    // Recipient suggestions
    if (status === 'PENDING') {
        return [
            `Hello! We can pick up "${listingTitle}" promptly today at your preferred time.`,
            'We have reusable insulated bags ready for safe transport.',
            'Please let us know if any specific pickup instructions apply.',
        ];
    }
    if (status === 'ACCEPTED') {
        if (msgLower.includes('ready') || msgLower.includes('bell') || msgLower.includes('entrance')) {
            return [
                'Thank you! Heading over now and will reach in roughly 15 minutes.',
                'Got it, will message you as soon as I arrive at the pickup point.',
                'Appreciate your generosity! See you shortly.',
            ];
        }
        return [
            'Thank you for accepting our request! Could you confirm the best pickup window & entrance?',
            'I am available to pick this up within the next hour. Does that work for you?',
            'Just arrived near the pickup address — ready whenever convenient!',
        ];
    }
    return [
        'Received safely! Thank you so much for sharing with our community.',
        'Everything arrived in great condition — leaving a 5-star trust review now!',
        'Thanks again for helping reduce food waste!',
    ];
}
