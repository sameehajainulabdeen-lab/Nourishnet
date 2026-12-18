import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// Load .env from project root
const envPath = path.join(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const t = line.trim();
        if (!t || t.startsWith('#')) continue;
        const idx = t.indexOf('=');
        if (idx > 0 && !process.env[t.slice(0, idx).trim()]) {
            process.env[t.slice(0, idx).trim()] = t.slice(idx + 1).trim();
        }
    }
}

const FOOD_ASSETS = [
    { file: 'seed-pulao.svg', emoji: '🍛', label: 'Veg Pulao & Kurma', bg1: '#fef3c7', bg2: '#fde68a', accent: '#b45309' },
    { file: 'seed-produce.svg', emoji: '🥬', label: 'Fresh Fruits & Produce', bg1: '#dcfce7', bg2: '#bbf7d0', accent: '#15803d' },
    { file: 'seed-bakery.svg', emoji: '🥐', label: 'Bakery Muffins & Cakes', bg1: '#ffedd5', bg2: '#fed7aa', accent: '#c2410c' },
    { file: 'seed-idli.svg', emoji: '🍲', label: 'South Indian Breakfast', bg1: '#fef9c3', bg2: '#fde047', accent: '#854d0e' },
    { file: 'seed-dairy.svg', emoji: '🧀', label: 'Chilled Dairy & Paneer', bg1: '#e0f2fe', bg2: '#bae6fd', accent: '#0369a1' },
    { file: 'seed-beverages.svg', emoji: '🧃', label: 'Fresh Fruit Juices', bg1: '#fce7f3', bg2: '#fbcfe8', accent: '#be185d' },
    { file: 'seed-grains.svg', emoji: '📦', label: 'Packaged Rice & Lentils', bg1: '#f1f5f9', bg2: '#e2e8f0', accent: '#334155' },
];

function ensureFoodAssets() {
    const dir = path.join(process.cwd(), 'public', 'uploads', 'listings');
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    for (const asset of FOOD_ASSETS) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${asset.bg1}" />
      <stop offset="100%" stop-color="${asset.bg2}" />
    </linearGradient>
  </defs>
  <rect width="800" height="480" fill="url(#g)" rx="24" />
  <circle cx="400" cy="205" r="108" fill="#ffffff" opacity="0.72" />
  <text x="400" y="232" font-size="112" text-anchor="middle" font-family="Segoe UI Emoji, Apple Color Emoji, sans-serif">${asset.emoji}</text>
  <text x="400" y="365" font-size="30" font-weight="700" fill="${asset.accent}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif">${asset.label}</text>
  <text x="400" y="405" font-size="18" font-weight="600" fill="#475569" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif">NourishNet Verified Surplus</text>
</svg>`;
        fs.writeFileSync(path.join(dir, asset.file), svg, 'utf8');
    }
}

async function seed() {
    if (!process.env.MONGODB_URI) {
        throw new Error('MONGODB_URI missing in .env');
    }

    ensureFoodAssets();
    await mongoose.connect(process.env.MONGODB_URI);
    const db = mongoose.connection.db;

    const usersCol = db.collection('users');
    const listingsCol = db.collection('foodlistings');
    const requestsCol = db.collection('foodrequests');
    const messagesCol = db.collection('messages');
    const notificationsCol = db.collection('notifications');
    const reviewsCol = db.collection('reviewratings');

    const defaultPasswordHash = await bcrypt.hash('Password123!', 10);

    async function upsertUser(doc, preserveExistingPassword = true) {
        const email = doc.email.toLowerCase().trim();
        const existing = await usersCol.findOne({ email });
        if (existing) {
            const updates = { ...doc };
            if (preserveExistingPassword) {
                delete updates.passwordHash;
            }
            // Don't clobber customized user fields if already set for real account
            if (email === 'sameeha.iou@gmail.com') {
                const patch = {};
                if (!existing.bio) patch.bio = doc.bio;
                if (!existing.organizationName) patch.organizationName = doc.organizationName;
                if (Object.keys(patch).length > 0) {
                    await usersCol.updateOne({ _id: existing._id }, { $set: patch });
                }
                return await usersCol.findOne({ _id: existing._id });
            }
            await usersCol.updateOne({ _id: existing._id }, { $set: updates });
            return await usersCol.findOne({ _id: existing._id });
        }
        const res = await usersCol.insertOne({
            ...doc,
            email,
            passwordHash: doc.passwordHash || defaultPasswordHash,
            createdAt: new Date(),
        });
        return await usersCol.findOne({ _id: res.insertedId });
    }

    // 1. Ensure Core Personas + Sameeha + Guest Individual Account
    const sameeha = await upsertUser({
        name: 'Sameeha',
        email: 'sameeha.iou@gmail.com',
        role: 'INDIVIDUAL',
        phone: '+91 7418216218',
        organizationName: 'Besant Nagar Community Share',
        bio: 'Community volunteer and surplus food donor actively reducing food waste across Chennai & Cuddalore.',
        address: {
            line1: '28, Besant Nagar',
            city: 'Chennai',
            state: 'Tamil Nadu',
            postalCode: '600028',
            country: 'India',
        },
        isVerified: true,
        avgRating: 0,
        reviewCount: 0,
        avatarUrl: '',
    });

    const guestUser = await upsertUser({
        name: 'Guest Community Member',
        email: 'guest@nourishnet.org',
        passwordHash: defaultPasswordHash,
        role: 'INDIVIDUAL',
        phone: '+91 98400 11223',
        bio: 'Unverified standard guest member account for testing recipient pickup & non-admin authorization guards.',
        address: {
            line1: '14 Gandhi Road, Adyar',
            city: 'Chennai',
            state: 'Tamil Nadu',
            postalCode: '600020',
            country: 'India',
        },
        isVerified: false,
        avgRating: 0,
        reviewCount: 0,
        organizationName: '',
        taxIdOrLicense: '',
        avatarUrl: '',
    }, false);

    const annapoorna = await upsertUser({
        name: 'Annapoorna Kitchen',
        email: 'annapoorna@partner.org',
        passwordHash: defaultPasswordHash,
        role: 'BUSINESS',
        phone: '+91 44 2441 8899',
        organizationName: 'Annapoorna Heritage Kitchens',
        taxIdOrLicense: 'FSSAI-TN-88412',
        bio: 'Zero-waste South Indian restaurant & catering kitchen donating fresh surplus meals daily.',
        address: {
            line1: '42 Lattice Bridge Road, Adyar',
            city: 'Chennai',
            state: 'Tamil Nadu',
            postalCode: '600020',
            country: 'India',
        },
        isVerified: true,
        avgRating: 4.9,
        reviewCount: 2,
        avatarUrl: '',
    }, false);

    const hopeShelter = await upsertUser({
        name: 'Hope Shelter Trust',
        email: 'hopeshelter@ngo.org',
        passwordHash: defaultPasswordHash,
        role: 'NGO',
        phone: '+91 98422 77665',
        organizationName: 'Hope Shelter & Community Food Bank',
        taxIdOrLicense: 'NGO-DARPAN-TN-2049',
        bio: 'Registered non-profit feeding 120+ families and seniors every evening across Chennai & Cuddalore.',
        address: {
            line1: '19 East Coast Road, Thiruvanmiyur',
            city: 'Chennai',
            state: 'Tamil Nadu',
            postalCode: '600041',
            country: 'India',
        },
        isVerified: true,
        avgRating: 5.0,
        reviewCount: 2,
        avatarUrl: '',
    }, false);

    const greenBasket = await upsertUser({
        name: 'GreenBasket Mart',
        email: 'greenbasket@market.org',
        passwordHash: defaultPasswordHash,
        role: 'BUSINESS',
        phone: '+91 97890 44321',
        organizationName: 'GreenBasket Fresh Organic Mart',
        taxIdOrLicense: 'FSSAI-TN-55301',
        bio: 'Neighborhood organic grocer sharing end-of-day fruits, vegetables, and chilled dairy before spoilage.',
        address: {
            line1: '105 Luz Church Road, Mylapore',
            city: 'Chennai',
            state: 'Tamil Nadu',
            postalCode: '600004',
            country: 'India',
        },
        isVerified: false, // Left unverified so Admin verification button can also be demonstrated
        avgRating: 4.7,
        reviewCount: 1,
        avatarUrl: '',
    }, false);

    const adminUser = await upsertUser({
        name: 'NourishNet Admin',
        email: 'admin@nourishnet.org',
        passwordHash: defaultPasswordHash,
        role: 'ADMIN',
        phone: '+91 44 2815 0000',
        organizationName: 'NourishNet Operations HQ',
        bio: 'Platform moderator & NGO credential verifier.',
        address: {
            line1: '1 Anna Salai',
            city: 'Chennai',
            state: 'Tamil Nadu',
            postalCode: '600002',
            country: 'India',
        },
        isVerified: true,
        avgRating: 5.0,
        reviewCount: 0,
        avatarUrl: '',
    }, false);

    const hoursFromNow = (h) => new Date(Date.now() + h * 3600 * 1000);
    const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000);

    // Helper: insert listing idempotently by { title, donorId }
    async function ensureListing(data) {
        const existing = await listingsCol.findOne({ title: data.title, donorId: data.donorId });
        if (existing) {
            await listingsCol.updateOne({ _id: existing._id }, { $set: data });
            return await listingsCol.findOne({ _id: existing._id });
        }
        const res = await listingsCol.insertOne({ ...data, createdAt: data.createdAt || new Date() });
        return await listingsCol.findOne({ _id: res.insertedId });
    }

    // Helper: insert request idempotently by { listingId, recipientId }
    async function ensureRequest(data) {
        const existing = await requestsCol.findOne({ listingId: data.listingId, recipientId: data.recipientId });
        if (existing) {
            await requestsCol.updateOne({ _id: existing._id }, { $set: data });
            return await requestsCol.findOne({ _id: existing._id });
        }
        const res = await requestsCol.insertOne({ ...data, createdAt: data.createdAt || new Date() });
        return await requestsCol.findOne({ _id: res.insertedId });
    }

    // 2. Preserve Sameeha's real uploaded listing if present & attach an incoming PENDING request
    const sameehaExistingBread = await listingsCol.findOne({
        donorId: sameeha._id,
        title: 'Fresh Artisanal Sourdough Bread & Pastries',
    });

    if (sameehaExistingBread) {
        await ensureRequest({
            listingId: sameehaExistingBread._id,
            recipientId: hopeShelter._id,
            status: 'PENDING',
            message: 'Hello Sameeha! Hope Shelter can collect the sourdough loaves today around 5:00 PM for 35 residents.',
            updatedAt: hoursAgo(1),
        });
    }

    // 3. Seed Sameeha's own Donations (AVAILABLE, RESERVED, PICKED_UP)
    const sameehaPulao = await ensureListing({
        title: 'Homemade Vegetable Pulao & Kurma (12 Meals)',
        description: 'Freshly cooked basmati veg pulao with coconut kurma packed in 12 hygienic food-grade containers.',
        category: 'COOKED_MEALS',
        dietaryTags: ['VEGETARIAN', 'HALAL', 'NUT_FREE'],
        imageUrls: ['/uploads/listings/seed-pulao.svg'],
        quantity: '5.5 kg (12 meal boxes)',
        estimatedWeightKg: 5.5,
        pickupWindow: 'Today 5:30 PM - 8:30 PM at Besant Nagar Main Gate',
        aiSafetyNotes: 'Perishable cooked food: keep hot (>60°C) or refrigerate immediately (<5°C). Best collected within 12 hours.',
        expiryDate: hoursFromNow(14),
        pickupLocation: { type: 'Point', coordinates: [79.7612, 11.4981] },
        status: 'AVAILABLE',
        donorId: sameeha._id,
        createdAt: hoursAgo(2),
    });

    await ensureRequest({
        listingId: sameehaPulao._id,
        recipientId: guestUser._id,
        status: 'PENDING',
        message: 'Hi Sameeha, I can pick up a few boxes for elderly neighbors nearby within 45 minutes.',
        updatedAt: hoursAgo(1),
    });

    const sameehaFruits = await ensureListing({
        title: 'Besant Nagar Fresh Fruit & Banana Crate',
        description: 'Surplus ripe Yelakki bananas, pomegranates, and sweet limes from community temple event.',
        category: 'PRODUCE',
        dietaryTags: ['VEGAN', 'VEGETARIAN', 'GLUTEN_FREE', 'DAIRY_FREE'],
        imageUrls: ['/uploads/listings/seed-produce.svg'],
        quantity: '8 kg crate',
        estimatedWeightKg: 8,
        pickupWindow: 'Today 4:00 PM - 7:00 PM',
        aiSafetyNotes: 'Keep fresh produce cool and dry. Transfer in breathable crates or paper bags.',
        expiryDate: hoursFromNow(48),
        pickupLocation: { type: 'Point', coordinates: [80.2667, 13.0002] },
        status: 'RESERVED',
        donorId: sameeha._id,
        createdAt: hoursAgo(6),
    });

    const sameehaReservedReq = await ensureRequest({
        listingId: sameehaFruits._id,
        recipientId: hopeShelter._id,
        status: 'ACCEPTED',
        message: 'Hope Shelter volunteer van is nearby and would love to pick up the fruit crate for our youth center.',
        updatedAt: hoursAgo(3),
    });

    const sameehaMuffins = await ensureListing({
        title: 'Evening Bakery Muffins & Tea Cakes',
        description: 'Freshly baked vanilla and chocolate chip muffins individually wrapped in parchment boxes.',
        category: 'BAKERY',
        dietaryTags: ['VEGETARIAN'],
        imageUrls: ['/uploads/listings/seed-bakery.svg'],
        quantity: '6 kg (40 muffins)',
        estimatedWeightKg: 6,
        pickupWindow: 'Collected at 6:15 PM',
        aiSafetyNotes: 'Store bakery items in sealed food-grade containers away from humidity.',
        expiryDate: hoursFromNow(24),
        pickupLocation: { type: 'Point', coordinates: [80.262, 13.004] },
        status: 'PICKED_UP',
        donorId: sameeha._id,
        createdAt: hoursAgo(30),
    });

    const sameehaCompletedDonorReq = await ensureRequest({
        listingId: sameehaMuffins._id,
        recipientId: hopeShelter._id,
        status: 'COMPLETED',
        message: 'Thank you! Our shelter children would enjoy these muffins for morning tea.',
        updatedAt: hoursAgo(20),
    });

    // 4. Seed Public Partner Listings (visible to Guest visitors AND Sameeha as Recipient)
    const annaIdli = await ensureListing({
        title: 'Steamed Idli, Sambar & Coconut Chutney Packs',
        description: 'Hot surplus breakfast batch packed hygienically in thermal containers from Annapoorna Kitchen.',
        category: 'COOKED_MEALS',
        dietaryTags: ['VEGETARIAN', 'VEGAN', 'DAIRY_FREE', 'NUT_FREE'],
        imageUrls: ['/uploads/listings/seed-idli.svg'],
        quantity: '12 kg (45 plates)',
        estimatedWeightKg: 12,
        pickupWindow: 'Today 11:30 AM - 2:30 PM at Adyar Rear Kitchen',
        aiSafetyNotes: 'Cooked meal with coconut chutney: keep chilled or consume promptly within 10 hours.',
        expiryDate: hoursFromNow(10), // Urgent rescue window!
        pickupLocation: { type: 'Point', coordinates: [80.2565, 13.0012] },
        status: 'AVAILABLE',
        donorId: annapoorna._id,
        createdAt: hoursAgo(1),
    });

    // Sameeha has a PENDING outgoing request on Annapoorna's Idli batch
    await ensureRequest({
        listingId: annaIdli._id,
        recipientId: sameeha._id,
        status: 'PENDING',
        message: 'Hi Annapoorna Kitchen, I can collect these meals for our local volunteer distribution at 1:00 PM!',
        updatedAt: hoursAgo(0.5),
    });

    const greenVeg = await ensureListing({
        title: 'Organic Farm Tomatoes, Carrots & Spinach',
        description: 'End-of-day fresh organic vegetables in spotless condition ready for community cooking.',
        category: 'PRODUCE',
        dietaryTags: ['VEGAN', 'VEGETARIAN', 'GLUTEN_FREE', 'DAIRY_FREE'],
        imageUrls: ['/uploads/listings/seed-produce.svg'],
        quantity: '7 kg crate',
        estimatedWeightKg: 7,
        pickupWindow: 'Today 5:00 PM - 8:00 PM at Luz Church Rd',
        aiSafetyNotes: 'Keep leafy greens cool and dry; wash thoroughly prior to preparation.',
        expiryDate: hoursFromNow(60),
        pickupLocation: { type: 'Point', coordinates: [80.2681, 13.0334] },
        status: 'RESERVED',
        donorId: greenBasket._id,
        createdAt: hoursAgo(5),
    });

    // Sameeha has an ACCEPTED outgoing request on GreenBasket's vegetables
    const sameehaAcceptedOutgoingReq = await ensureRequest({
        listingId: greenVeg._id,
        recipientId: sameeha._id,
        status: 'ACCEPTED',
        message: 'I can bring reusable cloth bags and pick up the organic crate at 6:00 PM today.',
        updatedAt: hoursAgo(2),
    });

    const annaRice = await ensureListing({
        title: 'Surplus Basmati Rice & Toor Dal (15 kg)',
        description: 'Factory-sealed surplus pantry packs of aged basmati rice and unpolished toor dal.',
        category: 'PACKAGED',
        dietaryTags: ['VEGAN', 'VEGETARIAN', 'GLUTEN_FREE', 'HALAL'],
        imageUrls: ['/uploads/listings/seed-grains.svg'],
        quantity: '15 kg (3 x 5kg packs)',
        estimatedWeightKg: 15,
        pickupWindow: 'Picked up yesterday evening',
        aiSafetyNotes: 'Dry packaged staples: verify outer seals are intact and store off the floor.',
        expiryDate: hoursFromNow(720),
        pickupLocation: { type: 'Point', coordinates: [80.2337, 13.0418] },
        status: 'PICKED_UP',
        donorId: annapoorna._id,
        createdAt: hoursAgo(40),
    });

    // Sameeha has a COMPLETED outgoing request (she can still leave a review!)
    await ensureRequest({
        listingId: annaRice._id,
        recipientId: sameeha._id,
        status: 'COMPLETED',
        message: 'Collecting for weekend community pantry distribution in Besant Nagar.',
        updatedAt: hoursAgo(18),
    });

    // Purely AVAILABLE public listings for Guests & Discovery browsing (different categories + nearby TN coordinates)
    await ensureListing({
        title: 'Chilled Paneer Cubes & Fresh Curd Packs',
        description: 'Refrigerated surplus paneer (200g x 15 packs) and fresh plain curd tubs well before best-before date.',
        category: 'DAIRY',
        dietaryTags: ['VEGETARIAN', 'GLUTEN_FREE', 'NUT_FREE'],
        imageUrls: ['/uploads/listings/seed-dairy.svg'],
        quantity: '6 kg chilled dairy',
        estimatedWeightKg: 6,
        pickupWindow: 'Today until 8:00 PM (bring insulated cooler bag)',
        aiSafetyNotes: 'Strict cold-chain required (<4°C). Bring insulated bag for pickup.',
        expiryDate: hoursFromNow(30),
        pickupLocation: { type: 'Point', coordinates: [79.754, 11.501] },
        status: 'AVAILABLE',
        donorId: greenBasket._id,
        createdAt: hoursAgo(3),
    });

    await ensureListing({
        title: 'Freshly Bottled Guava & Mango Nectar (24 Pack)',
        description: 'Sealed cold-pressed fruit juice bottles from an event surplus, chilled and ready for distribution.',
        category: 'BEVERAGES',
        dietaryTags: ['VEGAN', 'VEGETARIAN', 'GLUTEN_FREE', 'DAIRY_FREE', 'HALAL'],
        imageUrls: ['/uploads/listings/seed-beverages.svg'],
        quantity: '12 kg (24 x 500ml)',
        estimatedWeightKg: 12,
        pickupWindow: 'Daily 10:00 AM - 7:00 PM',
        aiSafetyNotes: 'Factory-sealed bottles; store cool away from direct sunlight.',
        expiryDate: hoursFromNow(120),
        pickupLocation: { type: 'Point', coordinates: [80.2496, 13.0067] },
        status: 'AVAILABLE',
        donorId: annapoorna._id,
        createdAt: hoursAgo(4),
    });

    await ensureListing({
        title: 'Dry Pantry Pasta, Oats & Lentil Combo Box',
        description: 'Unopened grocery surplus packs suitable for family emergency food parcels.',
        category: 'PACKAGED',
        dietaryTags: ['VEGAN', 'VEGETARIAN', 'DAIRY_FREE', 'NUT_FREE'],
        imageUrls: ['/uploads/listings/seed-grains.svg'],
        quantity: '9.5 kg assortment',
        estimatedWeightKg: 9.5,
        pickupWindow: 'Flexible pickup between 9 AM and 6 PM',
        aiSafetyNotes: 'Dry goods with intact factory seals.',
        expiryDate: hoursFromNow(360),
        pickupLocation: { type: 'Point', coordinates: [79.765, 11.491] },
        status: 'AVAILABLE',
        donorId: hopeShelter._id,
        createdAt: hoursAgo(5),
    });

    // Another completed donation between Annapoorna & Hope Shelter for rich guest impact stats
    const annaCompletedMeals = await ensureListing({
        title: 'Festival Veg Thali Surplus (60 Portions)',
        description: 'Packed community lunch trays redistributed to senior shelter homes.',
        category: 'COOKED_MEALS',
        dietaryTags: ['VEGETARIAN', 'HALAL'],
        imageUrls: ['/uploads/listings/seed-pulao.svg'],
        quantity: '24 kg (60 meals)',
        estimatedWeightKg: 24,
        pickupWindow: 'Completed',
        aiSafetyNotes: 'Consumed within 4 hours of preparation.',
        expiryDate: hoursFromNow(12),
        pickupLocation: { type: 'Point', coordinates: [80.2565, 13.0012] },
        status: 'PICKED_UP',
        donorId: annapoorna._id,
        createdAt: hoursAgo(72),
    });

    const hopeCompletedReq = await ensureRequest({
        listingId: annaCompletedMeals._id,
        recipientId: hopeShelter._id,
        status: 'COMPLETED',
        message: 'Hope Shelter van is ready to distribute all 60 trays before dinner!',
        updatedAt: hoursAgo(65),
    });

    // 5. Seed Messages for Sameeha's active conversations (both donor side & recipient side)
    async function ensureMessages(requestId, msgs) {
        const count = await messagesCol.countDocuments({ requestId });
        if (count === 0) {
            await messagesCol.insertMany(msgs.map((m) => ({ ...m, requestId })));
        }
    }

    await ensureMessages(sameehaReservedReq._id, [
        {
            senderId: hopeShelter._id,
            recipientId: sameeha._id,
            content: 'Hi Sameeha! Thank you for accepting our request for the Besant Nagar fruit crate.',
            isRead: true,
            createdAt: hoursAgo(2.5),
        },
        {
            senderId: sameeha._id,
            recipientId: hopeShelter._id,
            content: 'You are most welcome! Everything is washed and packed neatly in two crates.',
            isRead: true,
            createdAt: hoursAgo(2),
        },
        {
            senderId: hopeShelter._id,
            recipientId: sameeha._id,
            content: 'Our volunteer Ravi is heading toward Besant Nagar now and should arrive by 5:30 PM.',
            isRead: false,
            createdAt: hoursAgo(0.4),
        },
    ]);

    await ensureMessages(sameehaAcceptedOutgoingReq._id, [
        {
            senderId: greenBasket._id,
            recipientId: sameeha._id,
            content: 'Hi Sameeha! Your organic vegetable crate is set aside behind the Mylapore checkout counter.',
            isRead: true,
            createdAt: hoursAgo(1.5),
        },
        {
            senderId: greenBasket._id,
            recipientId: sameeha._id,
            content: 'Please ask for Karthik at the counter whenever you reach before 8:00 PM.',
            isRead: false,
            createdAt: hoursAgo(0.3),
        },
    ]);

    // 6. Seed Community Trust Reviews (leaves Sameeha's own submissions open for her to test ReviewModal!)
    async function ensureReview(doc) {
        const existing = await reviewsCol.findOne({ requestId: doc.requestId, reviewerId: doc.reviewerId });
        if (!existing) {
            await reviewsCol.insertOne({ ...doc, createdAt: doc.createdAt || new Date() });
        }
    }

    await ensureReview({
        reviewerId: hopeShelter._id,
        revieweeId: sameeha._id,
        listingId: sameehaMuffins._id,
        requestId: sameehaCompletedDonorReq._id,
        rating: 5,
        comment: 'Sameeha packed the bakery muffins cleanly and handover was effortless. Helped brighten 40 children\'s evening!',
        roleOfReviewer: 'RECIPIENT',
        createdAt: hoursAgo(16),
    });

    await ensureReview({
        reviewerId: hopeShelter._id,
        revieweeId: annapoorna._id,
        listingId: annaCompletedMeals._id,
        requestId: hopeCompletedReq._id,
        rating: 5,
        comment: 'Hot, hygienic, and generous portions delivered on schedule. Exemplary community partner!',
        roleOfReviewer: 'RECIPIENT',
        createdAt: hoursAgo(60),
    });

    await ensureReview({
        reviewerId: annapoorna._id,
        revieweeId: hopeShelter._id,
        listingId: annaCompletedMeals._id,
        requestId: hopeCompletedReq._id,
        rating: 5,
        comment: 'Hope Shelter team arrived on time with insulated containers and distributed all 60 meals smoothly.',
        roleOfReviewer: 'DONOR',
        createdAt: hoursAgo(58),
    });

    // Recompute Sameeha's live avgRating & reviewCount from reviewratings collection
    const sameehaRevAgg = await reviewsCol.aggregate([
        { $match: { revieweeId: sameeha._id } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]).toArray();
    if (sameehaRevAgg.length > 0) {
        await usersCol.updateOne(
            { _id: sameeha._id },
            {
                $set: {
                    avgRating: Math.round(sameehaRevAgg[0].avg * 10) / 10,
                    reviewCount: sameehaRevAgg[0].count,
                },
            }
        );
    }

    // 7. Seed Live Notifications for Sameeha (so her Bell Dropdown & sound system are immediately testable)
    const existingNotifCount = await notificationsCol.countDocuments({ recipientId: sameeha._id });
    if (existingNotifCount === 0) {
        await notificationsCol.insertMany([
            {
                recipientId: sameeha._id,
                senderId: hopeShelter._id,
                title: 'New Food Request Received',
                message: 'Hope Shelter Trust requested "Fresh Artisanal Sourdough Bread & Pastries" for 35 residents.',
                type: 'REQUEST_RECEIVED',
                link: '/dashboard',
                isRead: false,
                createdAt: hoursAgo(1),
            },
            {
                recipientId: sameeha._id,
                senderId: hopeShelter._id,
                title: 'New Message from Hope Shelter Trust',
                message: 'Regarding "Besant Nagar Fresh Fruit & Banana Crate": "Our volunteer Ravi is heading toward Besant Nagar now..."',
                type: 'NEW_MESSAGE',
                link: `/messages?requestId=${sameehaReservedReq._id}`,
                isRead: false,
                createdAt: hoursAgo(0.4),
            },
            {
                recipientId: sameeha._id,
                senderId: greenBasket._id,
                title: 'Food Request Accepted!',
                message: 'Your request for "Organic Farm Tomatoes, Carrots & Spinach" was accepted! Coordinate pickup in chat.',
                type: 'REQUEST_ACCEPTED',
                link: `/messages?requestId=${sameehaAcceptedOutgoingReq._id}`,
                isRead: false,
                createdAt: hoursAgo(2),
            },
            {
                recipientId: sameeha._id,
                senderId: hopeShelter._id,
                title: 'New Community Trust Review Received!',
                message: 'You received a 5-star review for "Evening Bakery Muffins & Tea Cakes"!',
                type: 'NEW_REVIEW',
                link: '/profile',
                isRead: false,
                createdAt: hoursAgo(16),
            },
        ]);
    }

    const summary = {
        users: await usersCol.countDocuments(),
        listings: await listingsCol.countDocuments(),
        availableListings: await listingsCol.countDocuments({ status: 'AVAILABLE' }),
        pickedUpListings: await listingsCol.countDocuments({ status: 'PICKED_UP' }),
        requests: await requestsCol.countDocuments(),
        messages: await messagesCol.countDocuments(),
        reviews: await reviewsCol.countDocuments(),
        sameehaNotifications: await notificationsCol.countDocuments({ recipientId: sameeha._id }),
    };

    console.log('Seed completed cleanly:', JSON.stringify(summary, null, 2));
    await mongoose.disconnect();
}

seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
});
