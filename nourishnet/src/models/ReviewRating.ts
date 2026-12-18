import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IReviewRating extends Document {
    reviewerId: mongoose.Types.ObjectId;
    revieweeId: mongoose.Types.ObjectId;
    listingId: mongoose.Types.ObjectId;
    requestId: mongoose.Types.ObjectId;
    rating: number; // 1 to 5
    comment: string;
    roleOfReviewer: 'DONOR' | 'RECIPIENT';
    createdAt: Date;
}

const ReviewRatingSchema: Schema = new Schema({
    reviewerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    revieweeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    listingId: { type: Schema.Types.ObjectId, ref: 'FoodListing', required: true },
    requestId: { type: Schema.Types.ObjectId, ref: 'FoodRequest', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, maxlength: 1000 },
    roleOfReviewer: { type: String, enum: ['DONOR', 'RECIPIENT'], required: true },
    createdAt: { type: Date, default: Date.now }
});

// Ensure a user can only submit one review per request
ReviewRatingSchema.index({ requestId: 1, reviewerId: 1 }, { unique: true });

const ReviewRating: Model<IReviewRating> = mongoose.models.ReviewRating || mongoose.model<IReviewRating>('ReviewRating', ReviewRatingSchema);
export default ReviewRating;
