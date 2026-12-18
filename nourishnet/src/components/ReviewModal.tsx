'use client';

import { useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';

interface ReviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    requestId: string;
    listingTitle: string;
    counterpartName: string;
    token: string | null;
    onSuccess?: () => void;
}

export default function ReviewModal({
    isOpen,
    onClose,
    requestId,
    listingTitle,
    counterpartName,
    token,
    onSuccess
}: ReviewModalProps) {
    const [rating, setRating] = useState<number>(5);
    const [hoverRating, setHoverRating] = useState<number>(0);
    const [comment, setComment] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    if (!isOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!token) return;

        setSubmitting(true);
        setError('');

        try {
            await axios.post(
                '/api/reviews',
                {
                    requestId,
                    rating,
                    comment: comment.trim()
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            toast.success('Thank you! Your review has been submitted and added to community trust scores.');
            if (onSuccess) onSuccess();
            onClose();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to submit review');
        } finally {
            setSubmitting(false);
        }
    };

    const getRatingLabel = (val: number) => {
        switch (val) {
            case 1: return '1 Star - Poor / Did not meet safety';
            case 2: return '2 Stars - Fair / Issues encountered';
            case 3: return '3 Stars - Good / Standard transaction';
            case 4: return '4 Stars - Very Good / Highly recommend';
            case 5: return '5 Stars - Excellent / Exemplary donation';
            default: return '';
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
            <div className="bg-white rounded-3xl max-w-lg w-full p-8 shadow-2xl border border-gray-100 relative">
                {/* Close Button */}
                <button
                    onClick={onClose}
                    className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 text-lg font-bold w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center"
                >
                    ✕
                </button>

                <div className="text-center mb-6">
                    <span className="text-4xl mb-2 inline-block">⭐</span>
                    <h2 className="text-2xl font-extrabold text-gray-900">Community Trust Review</h2>
                    <p className="text-xs text-gray-500 mt-1">
                        Rate your experience with <span className="font-bold text-gray-800">{counterpartName}</span> for <span className="italic">"{listingTitle}"</span>.
                    </p>
                </div>

                {error && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-medium">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Interactive Star Picker */}
                    <div className="text-center">
                        <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-2">
                            Select Rating
                        </label>
                        <div className="flex justify-center gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    onClick={() => setRating(star)}
                                    onMouseEnter={() => setHoverRating(star)}
                                    onMouseLeave={() => setHoverRating(0)}
                                    className="text-3xl focus:outline-none transition-transform hover:scale-125"
                                >
                                    {star <= (hoverRating || rating) ? '★' : '☆'}
                                </button>
                            ))}
                        </div>
                        <p className="text-xs font-semibold text-emerald-700 mt-2">
                            {getRatingLabel(hoverRating || rating)}
                        </p>
                    </div>

                    {/* Feedback Comment */}
                    <div>
                        <label className="block text-xs font-bold text-gray-700 mb-1">
                            Your Feedback (Punctuality, food quality & packaging, communication)
                        </label>
                        <textarea
                            rows={4}
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="Share constructive feedback to help build trust within our community..."
                            required
                            className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm text-gray-800"
                        />
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3 pt-2">
                        <button
                            type="submit"
                            disabled={submitting || !comment.trim()}
                            className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold py-3.5 rounded-2xl text-sm transition shadow-md"
                        >
                            {submitting ? 'Submitting Review...' : 'Submit Review'}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-6 py-3.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-2xl text-sm transition"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
