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

export default function IncomingRequestsPage() {
    const { user, token, isAuthenticated, isHydrated } = useSelector((state: RootState) => state.auth);
    const { socket } = useSocket();
    const router = useRouter();

    const [requests, setRequests] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'ACCEPTED' | 'COMPLETED' | 'REJECTED'>('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [processingId, setProcessingId] = useState<string | null>(null);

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

    const fetchIncoming = useCallback(async () => {
        if (!token) return;
        try {
            const res = await axios.get('/api/dashboard', {
                headers: { Authorization: `Bearer ${token}` },
            });
            setRequests(res.data.incomingRequests || []);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load incoming requests');
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        if (!isHydrated) return;
        if (!isAuthenticated) {
            router.push('/login');
            return;
        }
        if (token) {
            fetchIncoming();
        }
    }, [isHydrated, isAuthenticated, token, router, fetchIncoming]);

    useEffect(() => {
        if (!socket) return;
        const sync = () => fetchIncoming();
        socket.on('request:updated', sync);
        return () => {
            socket.off('request:updated', sync);
        };
    }, [socket, fetchIncoming]);

    const handleRespond = async (reqId: string, status: 'ACCEPTED' | 'REJECTED') => {
        setProcessingId(reqId);
        try {
            await axios.post(
                `/api/requests/${reqId}/respond`,
                { status },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            toast.success(status === 'ACCEPTED' ? 'Request accepted! Listing reserved.' : 'Request declined.');
            fetchIncoming();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to respond');
        } finally {
            setProcessingId(null);
        }
    };

    const handleComplete = async (reqId: string) => {
        setProcessingId(reqId);
        try {
            await axios.post(
                `/api/requests/${reqId}/complete`,
                {},
                { headers: { Authorization: `Bearer ${token}` } }
            );
            toast.success('Handover confirmed as COMPLETED!');
            fetchIncoming();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to confirm handover');
        } finally {
            setProcessingId(null);
        }
    };

    if (!isHydrated || loading) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-emerald-600"></div>
            </div>
        );
    }

    const counts = {
        ALL: requests.length,
        PENDING: requests.filter((r) => r.status === 'PENDING').length,
        ACCEPTED: requests.filter((r) => r.status === 'ACCEPTED').length,
        COMPLETED: requests.filter((r) => r.status === 'COMPLETED').length,
        REJECTED: requests.filter((r) => r.status === 'REJECTED').length,
    };

    const filteredRequests = requests.filter((req) => {
        if (statusFilter !== 'ALL' && req.status !== statusFilter) return false;
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            const title = (req.listingId?.title || '').toLowerCase();
            const recipient = (req.recipientId?.organizationName || req.recipientId?.name || '').toLowerCase();
            return title.includes(q) || recipient.includes(q);
        }
        return true;
    });

    return (
        <div className="max-w-6xl mx-auto py-6 sm:py-8 px-2 sm:px-4">
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl mb-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="inline-block bg-white/15 text-emerald-100 text-xs font-bold px-3 py-1 rounded-full mb-2">
                            📩 Donor Request Queue
                        </span>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                            Incoming Food Requests
                        </h1>
                        <p className="text-xs sm:text-sm text-emerald-100/90 mt-1">
                            Review recipient applications, chat live via Socket.IO, confirm handovers, and inspect reviews.
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href="/dashboard"
                            className="px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold transition"
                        >
                            &larr; Dashboard
                        </Link>
                        <Link
                            href="/listings/create"
                            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-bold transition"
                        >
                            + New Donation
                        </Link>
                    </div>
                </div>

                {/* Live KPI Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-3">
                        <span className="text-[11px] text-emerald-100 block">Pending Review</span>
                        <span className="text-2xl font-extrabold">{counts.PENDING}</span>
                    </div>
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-3">
                        <span className="text-[11px] text-emerald-100 block">Active Handovers</span>
                        <span className="text-2xl font-extrabold">{counts.ACCEPTED}</span>
                    </div>
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-3">
                        <span className="text-[11px] text-emerald-100 block">Completed</span>
                        <span className="text-2xl font-extrabold">{counts.COMPLETED}</span>
                    </div>
                    <div className="bg-white/10 backdrop-blur rounded-2xl p-3">
                        <span className="text-[11px] text-emerald-100 block">Total Requests</span>
                        <span className="text-2xl font-extrabold">{counts.ALL}</span>
                    </div>
                </div>
            </div>

            {/* Filters & Search */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex gap-2 overflow-x-auto pb-1 md:pb-0">
                    {(['ALL', 'PENDING', 'ACCEPTED', 'COMPLETED', 'REJECTED'] as const).map((tab) => (
                        <button
                            key={tab}
                            type="button"
                            onClick={() => setStatusFilter(tab)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                                statusFilter === tab
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            {tab} ({counts[tab]})
                        </button>
                    ))}
                </div>

                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter by food item or requester..."
                    className="w-full md:w-72 px-4 py-2 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-xs text-gray-800"
                />
            </div>

            {/* Request Cards */}
            {filteredRequests.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-12 text-center">
                    <span className="text-4xl block mb-2">📭</span>
                    <h2 className="font-bold text-gray-800 text-lg">No Incoming Requests Found</h2>
                    <p className="text-xs text-gray-500 mt-1 mb-5">
                        {statusFilter === 'ALL'
                            ? 'Post a surplus food donation to begin receiving requests from local NGOs and neighbors.'
                            : `No requests currently in ${statusFilter} status.`}
                    </p>
                    <Link
                        href="/listings/create"
                        className="inline-block bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition"
                    >
                        + Donate Surplus Food
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {filteredRequests.map((req) => {
                        const recipientLabel = req.recipientId?.organizationName || req.recipientId?.name || 'Recipient';
                        const hasReviewToView = Boolean(req.receivedReview || req.myReview);

                        return (
                            <div
                                key={req._id}
                                className="bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-lg transition-all p-5 sm:p-6 flex flex-col justify-between"
                            >
                                <div>
                                    {/* Listing Mini Banner */}
                                    <div className="flex items-start gap-3.5 pb-4 border-b border-gray-100">
                                        <Link
                                            href={`/listings/${req.listingId?._id}`}
                                            className="w-16 h-16 rounded-2xl bg-emerald-50 overflow-hidden flex-shrink-0 flex items-center justify-center border border-gray-100"
                                        >
                                            {req.listingId?.imageUrls?.[0] ? (
                                                <img
                                                    src={req.listingId.imageUrls[0]}
                                                    alt={req.listingId.title}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <span className="text-2xl">🍲</span>
                                            )}
                                        </Link>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-start justify-between gap-2">
                                                <Link
                                                    href={`/listings/${req.listingId?._id}`}
                                                    className="font-bold text-gray-900 text-base hover:text-emerald-700 line-clamp-1"
                                                >
                                                    {req.listingId?.title || 'Food Donation'}
                                                </Link>
                                                <span
                                                    className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase whitespace-nowrap ${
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
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                📦 {req.listingId?.quantity || 'Surplus'} • Requested{' '}
                                                {new Date(req.createdAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Requester Info & Message */}
                                    <div className="pt-4 space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <Link
                                                href={`/profile/${req.recipientId?._id}`}
                                                className="text-sm font-bold text-emerald-800 hover:underline flex items-center gap-1.5"
                                            >
                                                <span>👤 {recipientLabel}</span>
                                                {req.recipientId?.isVerified && (
                                                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                                                        ✓ Verified
                                                    </span>
                                                )}
                                            </Link>
                                            <span className="text-xs font-bold text-amber-500">
                                                {req.recipientId?.avgRating > 0
                                                    ? `★ ${req.recipientId.avgRating.toFixed(1)} (${req.recipientId.reviewCount || 0})`
                                                    : 'New Member'}
                                            </span>
                                        </div>

                                        <div className="bg-gray-50 border border-gray-100 rounded-2xl p-3.5 text-xs sm:text-sm text-gray-700 italic">
                                            &ldquo;{req.message}&rdquo;
                                        </div>
                                    </div>
                                </div>

                                {/* Actions Footer */}
                                <div className="pt-4 mt-4 border-t border-gray-100 flex flex-wrap gap-2">
                                    {req.status === 'PENDING' && (
                                        <>
                                            <button
                                                type="button"
                                                disabled={processingId === req._id}
                                                onClick={() => handleRespond(req._id, 'ACCEPTED')}
                                                className="flex-1 min-w-[110px] bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-xs font-bold transition disabled:opacity-50"
                                            >
                                                ✓ Accept Request
                                            </button>
                                            <button
                                                type="button"
                                                disabled={processingId === req._id}
                                                onClick={() => handleRespond(req._id, 'REJECTED')}
                                                className="px-4 py-2.5 bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded-xl text-xs font-bold transition disabled:opacity-50"
                                            >
                                                Decline
                                            </button>
                                        </>
                                    )}

                                    {req.status !== 'REJECTED' && (
                                        <Link
                                            href={`/messages?requestId=${req._id}`}
                                            className="flex-1 min-w-[115px] bg-slate-900 hover:bg-slate-800 text-white py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5"
                                        >
                                            <span>💬</span> Open Chat
                                        </Link>
                                    )}

                                    {req.status === 'ACCEPTED' && (
                                        <button
                                            type="button"
                                            disabled={processingId === req._id}
                                            onClick={() => handleComplete(req._id)}
                                            className="flex-1 min-w-[140px] bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl text-xs font-bold transition disabled:opacity-50"
                                        >
                                            ✓ Confirm Handover
                                        </button>
                                    )}

                                    {req.status === 'COMPLETED' && hasReviewToView && (
                                        <button
                                            type="button"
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
                                            className="flex-1 min-w-[130px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1"
                                        >
                                            <span>👁️</span> View Review ({(req.receivedReview || req.myReview)?.rating}★)
                                        </button>
                                    )}

                                    {req.status === 'COMPLETED' && !req.myReview && !req.receivedReview && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setReviewModalData({
                                                    isOpen: true,
                                                    requestId: req._id,
                                                    listingTitle: req.listingId?.title || 'Food Donation',
                                                    counterpartName: recipientLabel,
                                                })
                                            }
                                            className="flex-1 min-w-[130px] bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-xl text-xs font-bold transition"
                                        >
                                            ⭐ Review Recipient
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {reviewModalData && (
                <ReviewModal
                    isOpen={reviewModalData.isOpen}
                    onClose={() => setReviewModalData(null)}
                    requestId={reviewModalData.requestId}
                    listingTitle={reviewModalData.listingTitle}
                    counterpartName={reviewModalData.counterpartName}
                    token={token}
                    onSuccess={fetchIncoming}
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
