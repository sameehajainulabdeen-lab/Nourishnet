'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';

export default function PublicProfilePage() {
    const params = useParams();
    const router = useRouter();
    const id = params?.id as string;

    const [user, setUser] = useState<any>(null);
    const [completedDonations, setCompletedDonations] = useState<number>(0);
    const [reviews, setReviews] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        if (id) {
            fetchUser();
        }
    }, [id]);

    const fetchUser = async () => {
        try {
            setLoading(true);
            const res = await axios.get(`/api/users/${id}`);
            setUser(res.data.user);
            setCompletedDonations(res.data.completedDonations || 0);
            setReviews(res.data.reviews || []);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to load user profile');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-emerald-600"></div>
            </div>
        );
    }

    if (error || !user) {
        return (
            <div className="max-w-2xl mx-auto py-16 text-center px-4">
                <span className="text-4xl block mb-3">🔍</span>
                <h2 className="text-xl font-bold text-gray-800 mb-2">User Not Found</h2>
                <p className="text-gray-500 mb-6">{error || 'This user profile could not be located.'}</p>
                <Link
                    href="/listings"
                    className="inline-block bg-emerald-600 text-white font-semibold px-6 py-2.5 rounded-xl text-sm"
                >
                    Browse Active Listings
                </Link>
            </div>
        );
    }

    const avgRating = user.avgRating || 0;
    const reviewCount = user.reviewCount || 0;

    return (
        <div className="max-w-4xl mx-auto py-10 px-4 sm:px-6">
            <button
                onClick={() => router.back()}
                className="mb-6 text-sm text-gray-500 hover:text-gray-800 font-medium flex items-center gap-1.5 transition"
            >
                ← Back
            </button>

            {/* Profile Header Card */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-8">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-white text-3xl font-bold flex items-center justify-center shadow-lg shadow-emerald-500/20">
                            {user.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <div className="flex items-center gap-3">
                                <h1 className="text-2xl font-bold text-gray-900">{user.name}</h1>
                                {user.isVerified && (
                                    <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-1 rounded-full font-bold">
                                        ✓ Verified
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-2 mt-2">
                                <span className="text-xs px-2.5 py-1 rounded-lg font-bold bg-emerald-50 text-emerald-700 uppercase">
                                    {user.role}
                                </span>
                                {user.organizationName && (
                                    <span className="text-xs text-gray-600 font-medium">
                                        🏢 {user.organizationName}
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-gray-400 mt-2">
                                Member since {new Date(user.createdAt).toLocaleDateString()}
                            </p>
                        </div>
                    </div>

                    {/* Trust Rating Box */}
                    <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-5 text-center min-w-[160px]">
                        <span className="text-3xl font-extrabold text-emerald-800">
                            {avgRating > 0 ? avgRating.toFixed(1) : 'New'}
                        </span>
                        <div className="flex text-amber-400 text-sm mt-1 justify-center">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <span key={star}>
                                    {star <= Math.round(avgRating) ? '★' : '☆'}
                                </span>
                            ))}
                        </div>
                        <span className="text-xs text-emerald-600 block mt-1 font-medium">
                            {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                        </span>
                    </div>
                </div>

                {/* Bio / Mission statement */}
                {user.bio && (
                    <div className="mt-6 pt-6 border-t border-gray-100">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">About</h3>
                        <p className="text-sm text-gray-700 leading-relaxed">{user.bio}</p>
                    </div>
                )}

                {/* Quick Impact Stats */}
                <div className="mt-6 pt-6 border-t border-gray-100 grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <div className="bg-gray-50 rounded-2xl p-4 text-center">
                        <span className="text-2xl font-bold text-emerald-700">{completedDonations}</span>
                        <p className="text-xs text-gray-500 mt-1">Completed Donations</p>
                    </div>
                    <div className="bg-gray-50 rounded-2xl p-4 text-center">
                        <span className="text-2xl font-bold text-gray-900">{reviewCount}</span>
                        <p className="text-xs text-gray-500 mt-1">Community Reviews</p>
                    </div>
                    <div className="bg-gray-50 rounded-2xl p-4 text-center col-span-2 sm:col-span-1">
                        <span className="text-2xl font-bold text-emerald-600">
                            {user.isVerified ? 'Verified' : 'Active'}
                        </span>
                        <p className="text-xs text-gray-500 mt-1">Trust Status</p>
                    </div>
                </div>
            </div>

            {/* Reviews Section */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
                <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                    <span>⭐</span> Community Feedback & Ratings
                </h2>

                {reviews.length === 0 ? (
                    <div className="text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                        <span className="text-3xl block mb-2">🌱</span>
                        <p className="text-sm font-semibold text-gray-700">No reviews yet</p>
                        <p className="text-xs text-gray-400 mt-1">
                            This member hasn't received community reviews yet.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {reviews.map((rev) => (
                            <div key={rev._id} className="p-5 rounded-2xl bg-gray-50 border border-gray-100">
                                <div className="flex justify-between items-start mb-2">
                                    <div>
                                        <p className="font-bold text-sm text-gray-900">
                                            {rev.reviewerId?.name || 'Community Member'}
                                        </p>
                                        <span className="text-[11px] font-bold uppercase text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded">
                                            {rev.roleOfReviewer}
                                        </span>
                                    </div>
                                    <div className="flex text-amber-400 text-sm">
                                        {[1, 2, 3, 4, 5].map((star) => (
                                            <span key={star}>
                                                {star <= rev.rating ? '★' : '☆'}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                                <p className="text-xs text-gray-600 italic bg-white p-3 rounded-xl border border-gray-100 mb-2">
                                    "{rev.comment}"
                                </p>
                                <div className="flex justify-between text-[11px] text-gray-400">
                                    <span>Listing: {rev.listingId?.title || 'Food Donation'}</span>
                                    <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
