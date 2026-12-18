import mongoose, { Schema, Document, Model } from 'mongoose';

export type FoodCategory =
    | 'BAKERY'
    | 'PRODUCE'
    | 'COOKED_MEALS'
    | 'DAIRY'
    | 'PACKAGED'
    | 'BEVERAGES'
    | 'OTHER';

export interface IFoodListing extends Document {
    title: string;
    description: string;
    category: FoodCategory;
    dietaryTags: string[];
    imageUrls: string[];
    quantity: string;
    estimatedWeightKg: number;
    pickupWindow?: string;
    aiSafetyNotes?: string;
    expiryDate: Date;
    pickupLocation: {
        type: 'Point';
        coordinates: number[]; // [lng, lat]
    };
    status: 'AVAILABLE' | 'RESERVED' | 'PICKED_UP' | 'EXPIRED';
    donorId: mongoose.Types.ObjectId;
    createdAt: Date;
}

const FoodListingSchema: Schema = new Schema({
    title: { type: String, required: true },
    description: { type: String, default: '' },
    category: {
        type: String,
        enum: ['BAKERY', 'PRODUCE', 'COOKED_MEALS', 'DAIRY', 'PACKAGED', 'BEVERAGES', 'OTHER'],
        default: 'OTHER'
    },
    dietaryTags: { type: [String], default: [] },
    imageUrls: { type: [String], default: [] },
    quantity: { type: String, required: true },
    estimatedWeightKg: { type: Number, default: 2.5 },
    pickupWindow: { type: String, default: '' },
    aiSafetyNotes: { type: String, default: '' },
    expiryDate: { type: Date, required: true },
    pickupLocation: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [0, 0], index: '2dsphere' }
    },
    status: {
        type: String,
        enum: ['AVAILABLE', 'RESERVED', 'PICKED_UP', 'EXPIRED'],
        default: 'AVAILABLE'
    },
    donorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now }
});

const FoodListing: Model<IFoodListing> =
    mongoose.models.FoodListing || mongoose.model<IFoodListing>('FoodListing', FoodListingSchema);

export default FoodListing;
