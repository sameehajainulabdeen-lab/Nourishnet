'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';
import ReviewModal from '@/components/ReviewModal';
import ViewReviewModal from '@/components/ViewReviewModal';
import { useSocket } from '@/components/SocketProvider';
import { toast } from 'react-toastify';

export default function DashboardPage() {
    const { user, token, isAuthenticated, isHydrated } = useSelector((state: RootState) => state.auth);
    const { socket } = useSocket();
    const router = useRouter();

    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'donor' | 'recipient'>('donor');
    const [reviewModalData, setReviewModalData] = useState<{
        isOpen: boolean;
        requestId: string;
        listingTitle: string;
        counterpartName: string;
    } | null>(null);
    const [viewReviewData, setViewReviewData] = useState<{
        isOpen: boolean;
        requestId: string;
        listingTitle: string;
        counterpartName: string;
        myReview: any;
        receivedReview: any;
    } | null>(null);

    const fetchDashboard = useCallback(async () => {
        if (!token) return;
        try {
            const res = await axios.get('/api/dashboard', {
                headers: { Authorization: `Bearer ${token}` },
            });
            setData(res.data);
            if (user?.role === 'INDIVIDUAL' && (!res.data.myListings || res.data.myListings.length === 0)) {
                setActiveTab('recipient');
            }
        } catch (err) {
            console.error(err);
            toast.error('Failed to load dashboard data.');
        } finally {
            setLoading(false);
        }
    }, [token, user?.role]);

    useEffect(() => {
        if (!isHydrated) return;
        if (!isAuthenticated) {
            router.push('/login');
        } else if (token) {
            fetchDashboard();
        }
    }, [isHydrated, isAuthenticated, token, router, fetchDashboard]);

    useEffect(() => {
        if (!socket) return;
        const onSync = () => fetchDashboard();
        socket.on('request:updated', onSync);
        socket.on('listing:updated', onSync);
        return () => {
            socket.off('request:updated', onSync);
            socket.off('listing:updated', onSync);
        };
    }, [socket, fetchDashboard]);

    const handleRespond = async (reqId: string, status: 'ACCEPTED' | 'REJECTED') => {
        try {
            await axios.post(
                `/api/requests/${reqId}/respond`,
                { status },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            toast.success(status === 'ACCEPTED' ? 'Request accepted & listing reserved!' : 'Request declined.');
            fetchDashboard();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to update request');
        }
    };

    const handleComplete = async (reqId: string) => {
        try {
            await axios.post(
                `/api/requests/${reqId}/complete`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );
            toast.success('Food pickup confirmed and marked as COMPLETED!');
            fetchDashboard();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to complete transaction');
        }
    };

    if (!isHydrated || loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-emerald-600"></div>
            </div>
        );
    }

    if (!data) return <div className="p-4 text-center text-red-500">Error loading dashboard</div>;

    const impact = data.personalImpact || {
        rescuedKg: 0,
        mealsProvided: 0,
        carbonOffsetKg: 0,
        completedDonations: 0,
        completedPickups: 0,
    };

    const pendingIncomingCount = (data.incomingRequests || []).filter((r: any) => r.status === 'PENDING').length;

    return (
        <div className="max-w-6xl mx-auto py-6 sm:py-8 px-2 sm:px-4">
            {/* Hero Welcome & Personal Live Impact */}
            <div className="mb-8 p-6 sm:p-8 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 rounded-3xl shadow-xl text-white">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold mb-1">Welcome Back, {user?.name}!</h1>
                        <p className="opacity-90 text-xs sm:text-sm">
                            Manage your food donations, pickup requests, and real-time handovers.
                        </p>
                    </div>
                    <div className="grid grid-cols-3 gap-3 bg-white/15 backdrop-blur rounded-2xl p-3.5 sm:p-4 text-center">
                        <div>
                            <span className="text-lg sm:text-xl font-extrabold block">{impact.rescuedKg} kg</span>
                            <span className="text-[10px] sm:text-[11px] opacity-85">Food Rescued</span>
                        </div>
                        <div className="border-x border-white/20 px-2 sm:px-3">
                            <span className="text-lg sm:text-xl font-extrabold block">{impact.mealsProvided}</span>
                            <span className="text-[10px] sm:text-[11px] opacity-85">Meals Served</span>
                        </div>
                        <div>
                            <span className="text-lg sm:text-xl font-extrabold block">{impact.carbonOffsetKg} kg</span>
                            <span className="text-[10px] sm:text-[11px] opacity-85">CO₂e Saved</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Tabs & Quick Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-8 border-b border-gray-200 pb-2 sm:pb-0">
                <div className="flex space-x-5 overflow-x-auto">
                    {((data.myListings && data.myListings.length > 0) || user?.role !== 'INDIVIDUAL') && (
                        <button
                            onClick={() => setActiveTab('donor')}
                            className={`pb-3 px-1 font-semibold text-sm sm:text-lg whitespace-nowrap transition-colors ${
                                activeTab === 'donor'
                                    ? 'border-b-4 border-emerald-500 text-emerald-700'
                                    : 'text-gray-500 hover:text-gray-700'
                            }`}
                        >
                            My Donations ({data.myListings?.length || 0})
                        </button>
                    )}
                    <button
                        onClick={() => setActiveTab('recipient')}
                        className={`pb-3 px-1 font-semibold text-sm sm:text-lg whitespace-nowrap transition-colors ${
                            activeTab === 'recipient'
                                ? 'border-b-4 border-emerald-500 text-emerald-700'
                                : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        My Requests ({data.myRequests?.length || 0})
                    </button>
                </div>

                <div className="flex items-center gap-2 sm:mb-2">
                    <Link
                        href="/requests/incoming"
                        className="px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 whitespace-nowrap"
                    >
                        <span>📩 Incoming Requests</span>
                        {pendingIncomingCount > 0 && (
                            <span className="bg-amber-500 text-white text-[10px] px-1.5 py-0.2 rounded-full">
                                {pendingIncomingCount}
                            </span>
                        )}
                    </Link>
                    <Link
                        href="/listings/create"
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-sm whitespace-nowrap"
                    >
                        + New Donation
                    </Link>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-8">
                {/* Donor Section */}
                {activeTab === 'donor' && (
                    <div className="animate-fade-in">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Listings Column */}
                            <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-100">
                                <h2 className="text-lg sm:text-xl font-bold mb-5 text-gray-800 flex items-center gap-2">
                                    <span className="w-8 h-8 bg-emerald-100 text-emerald-600 rounded-lg flex items-center justify-center text-sm">
                                        📋
                                    </span>
                                    My Listings
                                </h2>
                                {data.myListings?.length === 0 ? (
                                    <p className="text-gray-500 italic text-sm">No listings created yet.</p>
                                ) : (
                                    <ul className="space-y-4">
                                        {data.myListings?.map((l: any) => (
                                            <li
                                                key={l._id}
                                                onClick={() => router.push(`/listings/${l._id}`)}
                                                className="p-4 bg-gray-50 rounded-xl border border-gray-100 hover:shadow-md hover:border-emerald-200 transition-all cursor-pointer"
                                            >
                                                <div className="flex justify-between items-start gap-2 mb-2">
                                                    <div>
                                                        <span className="font-bold text-gray-900 hover:text-emerald-700">
                                                            {l.title}
                                                        </span>
                                                        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 mt-0.5">
                                                            <span>📦 {l.quantity}</span>
                                                            <span>•</span>
                                                            <span>⏳ Exp: {new Date(l.expiryDate).toLocaleDateString()}</span>
                                                        </div>
                                                    </div>
                                                    <span
                                                        className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase whitespace-nowrap ${
                                                            l.status === 'AVAILABLE'
                                                                ? 'bg-green-100 text-green-700'
                                                                : l.status === 'RESERVED'
                                                                ? 'bg-amber-100 text-amber-700'
                                                                : l.status === 'PICKED_UP'
                                                                ? 'bg-blue-100 text-blue-700'
                                                                : 'bg-gray-200 text-gray-600'
                                                        }`}
                                                    >
                                                        {l.status === 'PICKED_UP' ? 'PICKED UP' : l.status}
                                                    </span>
                                                </div>
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="flex items-center justify-between pt-2 border-t border-gray-200/60 text-xs"
                                                >
                                                    <span className="text-gray-400">
                                                        Posted: {new Date(l.createdAt).toLocaleDateString()}
                                                    </span>
                                                    <div className="flex gap-3 font-semibold">
                                                        <Link href={`/listings/${l._id}`} className="text-emerald-600 hover:underline">
                                                            View
                                                        </Link>
                                                        {l.status === 'AVAILABLE' && (
                                                            <Link
                                                                href={`/listings/${l._id}/edit`}
                                                                className="text-gray-700 hover:underline"
                                                            >
                                                                Edit
                                                            </Link>
                                                        )}
                                                    </div>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {/* Incoming Requests Column */}
                            <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-gray-100">
                                <div className="flex items-center justify-between mb-5">
                                    <h2 className="text-lg sm:text-xl font-bold text-gray-800 flex items-center gap-2">
                                        <span className="w-8 h-8 bg-amber-100 text-amber-600 rounded-lg flex items-center justify-center text-sm">
                                            📩
                                        </span>
                                        Incoming Requests
                                    </h2>
                                    <Link
                                        href="/requests/incoming"
                                        className="text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:underline"
                                    >
                                        Manage All ({data.incomingRequests?.length || 0}) &rarr;
                                    </Link>
                                </div>

                                {data.incomingRequests?.length === 0 ? (
                                    <p className="text-gray-500 italic text-sm">No requests received yet.</p>
                                ) : (
                                    <div className="space-y-4">
                                        {data.incomingRequests?.slice(0, 6).map((req: any) => {
                                            const recipientLabel =
                                                req.recipientId?.organizationName || req.recipientId?.name || 'Recipient';
                                            const hasReviewToView = Boolean(req.receivedReview || req.myReview);

                                            return (
                                                <div
                                                    key={req._id}
                                                    className="p-4 sm:p-5 bg-gray-50/70 rounded-2xl border border-gray-200/80 hover:bg-white hover:shadow-md transition-all"
                                                >
                                                    <div className="flex items-start gap-3 mb-3">
                                                        <Link
                                                            href={`/listings/${req.listingId?._id}`}
                                                            className="w-12 h-12 rounded-xl bg-emerald-50 border border-gray-100 overflow-hidden flex-shrink-0 flex items-center justify-center"
                                                        >
                                                            {req.listingId?.imageUrls?.[0] ? (
                                                                <img
                                                                    src={req.listingId.imageUrls[0]}
                                                                    alt={req.listingId.title}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            ) : (
                                                                <span className="text-lg">🍲</span>
                                                            )}
                                                        </Link>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-start justify-between gap-2">
                                                                <Link
                                                                    href={`/listings/${req.listingId?._id}`}
                                                                    className="font-bold text-gray-900 hover:text-emerald-700 text-sm line-clamp-1"
                                                                >
                                                                    {req.listingId?.title}
                                                                </Link>
                                                                <span
                                                                    className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase whitespace-nowrap ${
                                                                        req.status === 'PENDING'
                                                                            ? 'bg-amber-100 text-amber-800'
                                                                            : req.status === 'ACCEPTED'
                                                                            ? 'bg-emerald-100 text-emerald-800'
                                                                            : req.status === 'COMPLETED'
                                                                            ? 'bg-blue-100 text-blue-800'
                                                                            : 'bg-red-100 text-red-700'
                                                                    }`}
                                                                >
                                                                    {req.status}
                                                                </span>
                                                            </div>
                                                            <div className="text-xs text-gray-600 mt-1 flex flex-wrap items-center gap-1.5">
                                                                <span>From:</span>
                                                                <Link
                                                                    href={`/profile/${req.recipientId?._id}`}
                                                                    className="font-bold text-emerald-700 hover:underline"
                                                                >
                                                                    {recipientLabel}
                                                                </Link>
                                                                {req.recipientId?.isVerified && (
                                                                    <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full font-bold">
                                                                        ✓ Verified
                                                                    </span>
                                                                )}
                                                                {req.recipientId?.avgRating > 0 && (
                                                                    <span className="text-amber-500 font-bold">
                                                                        ★ {req.recipientId.avgRating.toFixed(1)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <p className="text-xs sm:text-sm text-gray-600 mb-3 bg-white p-2.5 rounded-xl border border-gray-100 italic">
                                                        &ldquo;{req.message}&rdquo;
                                                    </p>

                                                    {req.status === 'PENDING' && (
                                                        <div className="flex gap-2.5">
                                                            <button
                                                                onClick={() => handleRespond(req._id, 'ACCEPTED')}
                                                                className="flex-1 bg-emerald-600 text-white py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
                                                            >
                                                                ✓ Accept
                                                            </button>
                                                            <button
                                                                onClick={() => handleRespond(req._id, 'REJECTED')}
                                                                className="flex-1 bg-white border border-red-200 text-red-600 py-2 rounded-xl text-xs font-bold hover:bg-red-50 transition"
                                                            >
                                                                Decline
                                                            </button>
                                                        </div>
                                                    )}

                                                    <div className="flex flex-wrap gap-2 mt-2.5">
                                                        {req.status !== 'REJECTED' && (
                                                            <Link
                                                                href={`/messages?requestId=${req._id}`}
                                                                className="flex-1 min-w-[110px] bg-white hover:bg-gray-100 text-gray-800 border border-gray-200 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                                                            >
                                                                <span>💬</span> Open Chat
                                                            </Link>
                                                        )}
                                                        {req.status === 'ACCEPTED' && (
                                                            <button
                                                                onClick={() => handleComplete(req._id)}
                                                                className="flex-1 min-w-[140px] bg-blue-600 text-white py-2 rounded-xl text-xs font-bold hover:bg-blue-700 shadow-sm transition flex items-center justify-center gap-1"
                                                            >
                                                                <span>✓</span> Mark Handover Complete
                                                            </button>
                                                        )}
                                                        {req.status === 'COMPLETED' && hasReviewToView && (
                                                            <button
                                                                onClick={() =>
                                                                    setViewReviewData({
                                                                        isOpen: true,
                                                                        requestId: req._id,
                                                                        listingTitle: req.listingId?.title || 'Food Donation',
                                                                        counterpartName: recipientLabel,
                                                                        myReview: req.myReview,
                                                                        receivedReview: req.receivedReview,
                                                                    })
                                                                }
                                                                className="flex-1 min-w-[130px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 py-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
                                                            >
                                                                <span>👁️</span> View Review ({(req.receivedReview || req.myReview)?.rating}★)
                                                            </button>
                                                        )}
                                                        {req.status === 'COMPLETED' && !hasReviewToView && (
                                                            <button
                                                                onClick={() =>
                                                                    setReviewModalData({
                                                                        isOpen: true,
                                                                        requestId: req._id,
                                                                        listingTitle: req.listingId?.title || 'Food Donation',
                                                                        counterpartName: recipientLabel,
                                                                    })
                                                                }
                                                                className="flex-1 min-w-[130px] bg-amber-500 hover:bg-amber-600 text-white py-2 rounded-xl text-xs font-bold shadow-sm transition flex items-center justify-center gap-1"
                                                            >
                                                                <span>⭐</span> Review Recipient
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Recipient Section */}
                {activeTab === 'recipient' && (
                    <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-gray-100 animate-fade-in">
                        <h2 className="text-xl font-bold mb-6 text-gray-800 flex items-center gap-2">
                            <span className="w-8 h-8 bg-blue-100 text-blue-600 rounded-lg flex items-center justify-center text-sm">
                                📤
                            </span>
                            My Requests
                        </h2>
                        {data.myRequests?.length === 0 ? (
                            <p className="text-gray-500 italic text-sm">You haven&apos;t requested any food yet.</p>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {data.myRequests?.map((req: any) => {
                                    const donorLabel =
                                        req.listingId?.donorId?.organizationName ||
                                        req.listingId?.donorId?.name ||
                                        'Community Donor';
                                    const hasReviewToView = Boolean(req.receivedReview || req.myReview);

                                    return (
                                        <div
                                            key={req._id}
                                            className="p-5 sm:p-6 border border-gray-100 rounded-2xl bg-gray-50 hover:bg-white hover:shadow-md transition-all"
                                        >
                                            <div className="flex justify-between items-start gap-2 mb-3">
                                                <div>
                                                    <Link
                                                        href={`/listings/${req.listingId?._id}`}
                                                        className="font-bold text-gray-900 hover:text-emerald-700"
                                                    >
                                                        {req.listingId?.title || 'Food Donation'}
                                                    </Link>
                                                    <p className="text-xs text-gray-500 mt-0.5">Donor: {donorLabel}</p>
                                                </div>
                                                <span
                                                    className={`text-xs px-3 py-1 rounded-full font-bold uppercase ${
                                                        req.status === 'PENDING'
                                                            ? 'bg-amber-100 text-amber-700'
                                                            : req.status === 'ACCEPTED'
                                                            ? 'bg-emerald-100 text-emerald-700'
                                                            : req.status === 'COMPLETED'
                                                            ? 'bg-blue-100 text-blue-700'
                                                            : 'bg-red-100 text-red-700'
                                                    }`}
                                                >
                                                    {req.status}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 mb-1">Message sent:</p>
                                            <p className="text-gray-700 bg-white p-3 rounded-lg border border-gray-100 text-sm mb-2">
                                                {req.message}
                                            </p>
                                            <p className="text-xs text-gray-400 text-right mb-2">
                                                {new Date(req.createdAt).toLocaleDateString()}
                                            </p>

                                            <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
                                                {req.status !== 'REJECTED' && (
                                                    <Link
                                                        href={`/messages?requestId=${req._id}`}
                                                        className="flex-1 min-w-[120px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 border border-emerald-200"
                                                    >
                                                        <span>💬</span> Open Chat
                                                    </Link>
                                                )}
                                                {req.status === 'ACCEPTED' && (
                                                    <button
                                                        onClick={() => handleComplete(req._id)}
                                                        className="flex-1 min-w-[140px] bg-emerald-600 text-white py-2 rounded-lg text-xs font-semibold hover:bg-emerald-700 shadow-sm transition flex items-center justify-center gap-1"
                                                    >
                                                        <span>✓</span> Confirm Received
                                                    </button>
                                                )}
                                                {req.status === 'COMPLETED' && hasReviewToView && (
                                                    <button
                                                        onClick={() =>
                                                            setViewReviewData({
                                                                isOpen: true,
                                                                requestId: req._id,
                                                                listingTitle: req.listingId?.title || 'Food Donation',
                                                                counterpartName: donorLabel,
                                                                myReview: req.myReview,
                                                                receivedReview: req.receivedReview,
                                                            })
                                                        }
                                                        className="flex-1 min-w-[130px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 py-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1"
                                                    >
                                                        <span>👁️</span> View Review ({(req.receivedReview || req.myReview)?.rating}★)
                                                    </button>
                                                )}
                                                {req.status === 'COMPLETED' && !hasReviewToView && (
                                                    <button
                                                        onClick={() =>
                                                            setReviewModalData({
                                                                isOpen: true,
                                                                requestId: req._id,
                                                                listingTitle: req.listingId?.title || 'Food Donation',
                                                                counterpartName: donorLabel,
                                                            })
                                                        }
                                                        className="flex-1 min-w-[130px] bg-amber-500 hover:bg-amber-600 text-white py-2 rounded-lg text-xs font-bold shadow-sm transition flex items-center justify-center gap-1"
                                                    >
                                                        <span>⭐</span> Review Donor
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {reviewModalData && (
                <ReviewModal
                    isOpen={reviewModalData.isOpen}
                    onClose={() => setReviewModalData(null)}
                    requestId={reviewModalData.requestId}
                    listingTitle={reviewModalData.listingTitle}
                    counterpartName={reviewModalData.counterpartName}
                    token={token}
                    onSuccess={fetchDashboard}
                />
            )}

            {viewReviewData && (
                <ViewReviewModal
                    isOpen={viewReviewData.isOpen}
                    onClose={() => setViewReviewData(null)}
                    listingTitle={viewReviewData.listingTitle}
                    counterpartName={viewReviewData.counterpartName}
                    myReview={viewReviewData.myReview}
                    receivedReview={viewReviewData.receivedReview}
                    onLeaveReview={
                        !viewReviewData.myReview
                            ? () =>
                                  setReviewModalData({
                                      isOpen: true,
                                      requestId: viewReviewData.requestId,
                                      listingTitle: viewReviewData.listingTitle,
                                      counterpartName: viewReviewData.counterpartName,
                                  })
                            : undefined
                    }
                />
            )}
        </div>
    );
}
