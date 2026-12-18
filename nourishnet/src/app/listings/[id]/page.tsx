'use client';

import { useEffect, useState, use } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';

interface Donor {
    _id: string;
    name: string;
    email: string;
    role: string;
    organizationName?: string;
    isVerified?: boolean;
    bio?: string;
    avgRating?: number;
    reviewCount?: number;
    phone?: string;
    address?: {
        line1?: string;
        city?: string;
        state?: string;
        postalCode?: string;
        country?: string;
    };
}

interface FoodListing {
    _id: string;
    title: string;
    description: string;
    category?: string;
    dietaryTags?: string[];
    quantity: string;
    estimatedWeightKg?: number;
    pickupWindow?: string;
    aiSafetyNotes?: string;
    expiryDate: string;
    status: 'AVAILABLE' | 'RESERVED' | 'PICKED_UP' | 'EXPIRED';
    imageUrls?: string[];
    pickupLocation?: {
        type: string;
        coordinates: [number, number];
    };
    donorId: Donor;
    donorReviews?: Array<{
        _id: string;
        rating: number;
        comment: string;
        createdAt: string;
        reviewerId?: { name: string; role?: string };
    }>;
    createdAt: string;
}

export default function SingleListingPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const router = useRouter();
    const { user, token, isAuthenticated } = useSelector((state: RootState) => state.auth);

    const [listing, setListing] = useState<FoodListing | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [requestMessage, setRequestMessage] = useState(
        'I would like to pick up this food item and can arrive during your preferred pickup window.'
    );
    const [submittingRequest, setSubmittingRequest] = useState(false);
    const [requestSuccess, setRequestSuccess] = useState(false);
    const [startingChat, setStartingChat] = useState(false);
    const [confirmingDelete, setConfirmingDelete] = useState(false);

    useEffect(() => {
        fetchListingDetails();
    }, [id]);

    const fetchListingDetails = async () => {
        try {
            setLoading(true);
            const res = await axios.get(`/api/listings/${id}`);
            setListing(res.data);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Listing not found');
        } finally {
            setLoading(false);
        }
    };

    const handleRequestSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isAuthenticated || !token) {
            router.push('/login');
            return;
        }

        setSubmittingRequest(true);
        setError('');
        try {
            await axios.post(
                `/api/listings/${id}/requests`,
                { message: requestMessage },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setRequestSuccess(true);
            toast.success('Your requisition has been sent to the donor!');
        } catch (err: any) {
            const msg = err.response?.data?.error || 'Failed to submit request';
            setError(msg);
            toast.error(msg);
        } finally {
            setSubmittingRequest(false);
        }
    };

    const handleStartChat = async () => {
        if (!isAuthenticated || !token) {
            toast.info('Please sign in to chat with the donor.');
            router.push('/login');
            return;
        }
        setStartingChat(true);
        try {
            const res = await axios.post(
                '/api/messages/start',
                { listingId: id },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            router.push(`/messages?requestId=${res.data.requestId}`);
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Could not open chat thread');
        } finally {
            setStartingChat(false);
        }
    };

    const handleDeleteListing = async () => {
        try {
            await axios.delete(`/api/listings/${id}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            toast.success('Listing removed successfully.');
            router.push('/listings');
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to delete listing');
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-600"></div>
            </div>
        );
    }

    if (error && !listing) {
        return (
            <div className="max-w-2xl mx-auto py-16 px-4 text-center">
                <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-2xl mb-6">
                    <h2 className="text-xl font-bold mb-2">Error Loading Listing</h2>
                    <p>{error}</p>
                </div>
                <Link href="/listings" className="text-emerald-600 font-semibold hover:underline">
                    &larr; Return to Available Food
                </Link>
            </div>
        );
    }

    if (!listing) return null;

    const isOwner = user?._id === listing.donorId?._id;
    const isAvailable = listing.status === 'AVAILABLE';
    const coords = listing.pickupLocation?.coordinates || [0, 0];
    const hasCoordinates = coords[0] !== 0 || coords[1] !== 0;

    const bboxDelta = 0.015;
    const osmEmbedUrl = hasCoordinates
        ? `https://www.openstreetmap.org/export/embed.html?bbox=${coords[0] - bboxDelta},${coords[1] - bboxDelta},${coords[0] + bboxDelta},${coords[1] + bboxDelta}&layer=mapnik&marker=${coords[1]},${coords[0]}`
        : null;

    return (
        <div className="max-w-5xl mx-auto py-8 px-4">
            <div className="mb-6">
                <Link href="/listings" className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1">
                    &larr; Back to Food Listings
                </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left column: Food Media, Details, AI Safety & Map */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-3xl overflow-hidden shadow-lg border border-gray-100 p-8">
                        {/* Image display */}
                        <div className="rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 h-64 flex items-center justify-center mb-6 relative overflow-hidden">
                            {listing.imageUrls && listing.imageUrls.length > 0 ? (
                                <img
                                    src={listing.imageUrls[0]}
                                    alt={listing.title}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <span className="text-7xl">🍲</span>
                            )}
                            <span className="absolute top-4 left-4 text-xs font-extrabold px-3 py-1 rounded-full bg-white/95 text-gray-800 uppercase">
                                {(listing.category || 'OTHER').replace('_', ' ')}
                            </span>
                            <span
                                className={`absolute top-4 right-4 text-xs font-extrabold px-4 py-1.5 rounded-full uppercase tracking-wider shadow-sm ${
                                    listing.status === 'AVAILABLE'
                                        ? 'bg-emerald-600 text-white'
                                        : listing.status === 'RESERVED'
                                        ? 'bg-amber-500 text-white'
                                        : listing.status === 'PICKED_UP'
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-gray-400 text-white'
                                }`}
                            >
                                {listing.status === 'PICKED_UP' ? 'PICKED UP' : listing.status}
                            </span>
                        </div>

                        {listing.imageUrls && listing.imageUrls.length > 1 && (
                            <div className="grid grid-cols-3 gap-3 mb-6">
                                {listing.imageUrls.map((url, idx) => (
                                    <img
                                        key={idx}
                                        src={url}
                                        alt={`${listing.title} gallery ${idx + 1}`}
                                        className="w-full h-24 object-cover rounded-xl border border-gray-200"
                                    />
                                ))}
                            </div>
                        )}

                        <h1 className="text-3xl font-extrabold text-gray-900 mb-3">{listing.title}</h1>

                        {listing.dietaryTags && listing.dietaryTags.length > 0 && (
                            <div className="flex flex-wrap gap-2 mb-5">
                                {listing.dietaryTags.map((tag) => (
                                    <span
                                        key={tag}
                                        className="text-xs font-bold bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200"
                                    >
                                        ✓ {tag.replace('_', ' ')}
                                    </span>
                                ))}
                            </div>
                        )}

                        {/* Quick KPIs */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                <span className="text-xs text-gray-500 block mb-1">Quantity</span>
                                <span className="font-bold text-gray-900 text-sm">📦 {listing.quantity}</span>
                            </div>
                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                <span className="text-xs text-gray-500 block mb-1">Est. Impact</span>
                                <span className="font-bold text-emerald-700 text-sm">
                                    🍽️ ~{Math.max(1, Math.round((listing.estimatedWeightKg || 2.5) * 2.2))} meals
                                </span>
                            </div>
                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                <span className="text-xs text-gray-500 block mb-1">Best Before</span>
                                <span className="font-bold text-red-600 text-sm">
                                    ⏳ {new Date(listing.expiryDate).toLocaleDateString()}
                                </span>
                            </div>
                            <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-100">
                                <span className="text-xs text-gray-500 block mb-1">Listed On</span>
                                <span className="font-bold text-gray-700 text-sm">
                                    📅 {new Date(listing.createdAt).toLocaleDateString()}
                                </span>
                            </div>
                        </div>

                        {listing.pickupWindow && (
                            <div className="mb-6 bg-blue-50/70 border border-blue-100 rounded-2xl p-4 text-xs text-blue-900 flex items-center gap-2">
                                <span className="text-base">🕒</span>
                                <span>
                                    <strong>Preferred Pickup Window:</strong> {listing.pickupWindow}
                                </span>
                            </div>
                        )}

                        {listing.aiSafetyNotes && (
                            <div className="mb-6 bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4">
                                <p className="text-xs font-bold text-emerald-900 mb-1 flex items-center gap-1.5">
                                    <span>✨</span> AI Food Safety &amp; Handling Guidance
                                </p>
                                <p className="text-xs text-emerald-800 leading-relaxed">{listing.aiSafetyNotes}</p>
                            </div>
                        )}

                        {/* Description */}
                        <div className="border-t border-gray-100 pt-6">
                            <h2 className="text-lg font-bold text-gray-900 mb-2">Description &amp; Notes</h2>
                            <p className="text-gray-700 leading-relaxed whitespace-pre-line">
                                {listing.description || 'No detailed description provided.'}
                            </p>
                        </div>

                        {/* Location Details & Embedded Map Pin */}
                        <div className="border-t border-gray-100 pt-6 mt-6">
                            <h2 className="text-lg font-bold text-gray-900 mb-2 flex items-center gap-1.5">
                                <span>📍</span> Pickup Location
                            </h2>
                            <p className="text-gray-700 text-sm mb-3">
                                {[
                                    listing.donorId?.address?.line1,
                                    listing.donorId?.address?.city,
                                    listing.donorId?.address?.state,
                                    listing.donorId?.address?.country,
                                ]
                                    .filter(Boolean)
                                    .join(', ') || 'Coordinate exact pickup address via direct chat after request acceptance'}
                            </p>

                            {osmEmbedUrl && (
                                <div className="rounded-2xl overflow-hidden border border-gray-200 h-56">
                                    <iframe
                                        title="Pickup Location Pin"
                                        src={osmEmbedUrl}
                                        className="w-full h-full border-0"
                                        loading="lazy"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Owner Controls */}
                        {isOwner && (
                            <div className="border-t border-gray-100 pt-6 mt-6 flex flex-wrap items-center gap-3">
                                {isAvailable && (
                                    <Link
                                        href={`/listings/${listing._id}/edit`}
                                        className="px-5 py-2.5 bg-gray-800 text-white rounded-xl font-bold text-sm hover:bg-gray-900 transition"
                                    >
                                        Edit Listing
                                    </Link>
                                )}
                                <button
                                    type="button"
                                    onClick={handleStartChat}
                                    disabled={startingChat}
                                    className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition flex items-center gap-1.5"
                                >
                                    <span>💬</span>
                                    <span>{startingChat ? 'Opening...' : 'Chat with Recipient'}</span>
                                </button>
                                {isAvailable &&
                                    (!confirmingDelete ? (
                                        <button
                                            onClick={() => setConfirmingDelete(true)}
                                            className="px-5 py-2.5 bg-red-50 text-red-600 border border-red-200 rounded-xl font-bold text-sm hover:bg-red-100 transition"
                                        >
                                            Cancel &amp; Delete
                                        </button>
                                    ) : (
                                        <div className="flex items-center gap-2 bg-red-50 px-4 py-2 rounded-xl border border-red-200">
                                            <span className="text-xs font-bold text-red-700">Confirm permanent delete?</span>
                                            <button
                                                onClick={handleDeleteListing}
                                                className="px-3 py-1 bg-red-600 text-white rounded-lg text-xs font-bold"
                                            >
                                                Yes, Delete
                                            </button>
                                            <button
                                                onClick={() => setConfirmingDelete(false)}
                                                className="px-3 py-1 bg-white text-gray-600 rounded-lg text-xs font-semibold border"
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right column: Donor Card & Request Submission */}
                <div className="space-y-6">
                    {/* Donor Card */}
                    <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-md">
                        <h2 className="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <span className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm">
                                👤
                            </span>
                            About the Donor
                        </h2>
                        <div className="space-y-2 text-sm">
                            <Link
                                href={`/profile/${listing.donorId?._id}`}
                                className="font-bold text-gray-900 text-base hover:text-emerald-700 transition flex items-center justify-between"
                            >
                                <span className="flex items-center gap-1.5">
                                    {listing.donorId?.organizationName || listing.donorId?.name}
                                    {listing.donorId?.isVerified && (
                                        <span className="text-emerald-600 text-xs font-bold" title="Verified Partner">
                                            ✓
                                        </span>
                                    )}
                                </span>
                                <span className="text-xs text-emerald-600 font-semibold">Profile &rarr;</span>
                            </Link>
                            <div className="flex items-center gap-2">
                                <span className="inline-block text-xs font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700">
                                    {listing.donorId?.role || 'DONOR'}
                                </span>
                                {typeof listing.donorId?.avgRating === 'number' && listing.donorId.avgRating > 0 && (
                                    <span className="text-xs text-amber-500 font-bold flex items-center gap-1">
                                        ★ {listing.donorId.avgRating.toFixed(1)} ({listing.donorId.reviewCount || 0})
                                    </span>
                                )}
                            </div>
                            {listing.donorId?.phone && (
                                <p className="text-gray-500 text-xs">📞 {listing.donorId.phone}</p>
                            )}
                        </div>

                        {listing.donorReviews && listing.donorReviews.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-gray-100 space-y-2">
                                <p className="text-xs font-bold text-gray-500 uppercase">Recent Community Feedback</p>
                                {listing.donorReviews.slice(0, 2).map((rev) => (
                                    <div key={rev._id} className="bg-gray-50 p-2.5 rounded-xl text-xs">
                                        <div className="flex justify-between font-bold text-gray-700 mb-0.5">
                                            <span>{rev.reviewerId?.name || 'Member'}</span>
                                            <span className="text-amber-500">★ {rev.rating}</span>
                                        </div>
                                        <p className="text-gray-500 italic line-clamp-2">&ldquo;{rev.comment}&rdquo;</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Requisition Card */}
                    <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-md">
                        <h2 className="text-lg font-bold text-gray-900 mb-3">Request This Food</h2>

                        {isOwner ? (
                            <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl text-sm">
                                You are the owner of this donation. Self-requests are disabled.
                            </div>
                        ) : requestSuccess ? (
                            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-sm space-y-2">
                                <p className="font-bold">✓ Request Submitted!</p>
                                <p className="text-xs">
                                    The donor received a real-time alert for your request.
                                </p>
                                <div className="flex flex-wrap gap-3 pt-1">
                                    <Link href="/dashboard" className="text-xs font-bold text-emerald-700 underline">
                                        Go to Dashboard &rarr;
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={handleStartChat}
                                        className="text-xs font-bold text-slate-900 underline"
                                    >
                                        💬 Open Live Chat
                                    </button>
                                </div>
                            </div>
                        ) : !isAvailable ? (
                            <div className="bg-gray-100 text-gray-600 p-4 rounded-xl text-sm space-y-3">
                                <p>This item is currently {listing.status.toLowerCase()} and no longer accepting new requests.</p>
                                <button
                                    type="button"
                                    onClick={handleStartChat}
                                    disabled={startingChat}
                                    className="w-full bg-slate-900 hover:bg-slate-800 text-white py-2.5 rounded-xl font-bold text-xs transition"
                                >
                                    💬 Open Existing Chat Thread
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {isAvailable ? (
                                    <form onSubmit={handleRequestSubmit} className="space-y-4">
                                        {error && (
                                            <div className="bg-red-50 text-red-600 p-3 rounded-xl text-xs font-medium border border-red-100">
                                                {error}
                                            </div>
                                        )}
                                        <div>
                                            <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                                                Message &amp; Estimated Pickup Time
                                            </label>
                                            <textarea
                                                rows={3}
                                                value={requestMessage}
                                                onChange={(e) => setRequestMessage(e.target.value)}
                                                placeholder="Let the donor know when you can collect this donation..."
                                                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm text-gray-800"
                                                required
                                            />
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={submittingRequest}
                                            className="w-full bg-emerald-600 text-white py-3.5 rounded-xl font-bold shadow-md hover:bg-emerald-700 hover:shadow-lg transition-all disabled:bg-gray-400"
                                        >
                                            {submittingRequest ? 'Submitting Request...' : 'Confirm & Request Food'}
                                        </button>
                                    </form>
                                ) : null}

                                <button
                                    type="button"
                                    onClick={handleStartChat}
                                    disabled={startingChat}
                                    className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 shadow-sm"
                                >
                                    <span>💬</span>
                                    <span>{startingChat ? 'Opening Live Chat...' : 'Message Donor (Socket.IO Chat)'}</span>
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
