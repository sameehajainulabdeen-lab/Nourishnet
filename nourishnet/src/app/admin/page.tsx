'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useRouter, useSearchParams } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';
import { toast } from 'react-toastify';
import { useSocket } from '@/components/SocketProvider';

type AdminTab = 'metrics' | 'users' | 'listings' | 'support';

function AdminPortalContent() {
    const { user, token, isAuthenticated, isHydrated } = useSelector((state: RootState) => state.auth);
    const { socket } = useSocket();
    const router = useRouter();
    const searchParams = useSearchParams();
    const tabParam = searchParams.get('tab') as AdminTab | null;

    const [activeTab, setActiveTab] = useState<AdminTab>(
        tabParam && ['metrics', 'users', 'listings', 'support'].includes(tabParam) ? tabParam : 'metrics'
    );
    const [loading, setLoading] = useState(true);

    // Metrics & AI Insights state
    const [metrics, setMetrics] = useState<any>(null);
    const [aiInsights, setAiInsights] = useState<any>(null);

    // Privacy-sanitized partner governance state
    const [users, setUsers] = useState<any[]>([]);
    const [userRoleFilter, setUserRoleFilter] = useState('ALL');
    const [userSearch, setUserSearch] = useState('');
    const [usersLoading, setUsersLoading] = useState(false);
    const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

    // Listings moderation state
    const [listings, setListings] = useState<any[]>([]);
    const [listingStatusFilter, setListingStatusFilter] = useState('ALL');
    const [listingsLoading, setListingsLoading] = useState(false);
    const [confirmDeleteListingId, setConfirmDeleteListingId] = useState<string | null>(null);

    // Support tickets state
    const [tickets, setTickets] = useState<any[]>([]);
    const [ticketStatusFilter, setTicketStatusFilter] = useState('ALL');
    const [ticketsLoading, setTicketsLoading] = useState(false);
    const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
    const [savingTicketId, setSavingTicketId] = useState<string | null>(null);

    useEffect(() => {
        if (tabParam && ['metrics', 'users', 'listings', 'support'].includes(tabParam)) {
            setActiveTab(tabParam);
        }
    }, [tabParam]);

    const fetchMetrics = useCallback(async () => {
        if (!token) return;
        try {
            setLoading(true);
            const [metricsRes, insightsRes] = await Promise.all([
                axios.get('/api/admin/metrics', { headers: { Authorization: `Bearer ${token}` } }),
                axios.get('/api/ai/insights'),
            ]);
            setMetrics(metricsRes.data.metrics);
            setAiInsights(insightsRes.data);
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to load admin metrics');
        } finally {
            setLoading(false);
        }
    }, [token]);

    const fetchUsers = useCallback(async () => {
        if (!token) return;
        try {
            setUsersLoading(true);
            const params = new URLSearchParams();
            if (userRoleFilter !== 'ALL') params.set('role', userRoleFilter);
            if (userSearch.trim()) params.set('search', userSearch.trim());

            const res = await axios.get(`/api/admin/users?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setUsers(res.data);
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to fetch partner records');
        } finally {
            setUsersLoading(false);
        }
    }, [token, userRoleFilter, userSearch]);

    const fetchListings = useCallback(async () => {
        if (!token) return;
        try {
            setListingsLoading(true);
            const params = new URLSearchParams();
            if (listingStatusFilter !== 'ALL') params.set('status', listingStatusFilter);

            const res = await axios.get(`/api/admin/listings?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setListings(res.data);
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to fetch listings');
        } finally {
            setListingsLoading(false);
        }
    }, [token, listingStatusFilter]);

    const fetchTickets = useCallback(async () => {
        if (!token) return;
        try {
            setTicketsLoading(true);
            const params = new URLSearchParams();
            if (ticketStatusFilter !== 'ALL') params.set('status', ticketStatusFilter);
            const res = await axios.get(`/api/support?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setTickets(Array.isArray(res.data) ? res.data : []);
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to load support tickets');
        } finally {
            setTicketsLoading(false);
        }
    }, [token, ticketStatusFilter]);

    useEffect(() => {
        if (!isHydrated) return;
        if (!isAuthenticated) {
            router.push('/admin/login');
            return;
        }
        if (token && user?.role === 'ADMIN') {
            fetchMetrics();
        } else if (user && user.role !== 'ADMIN') {
            setLoading(false);
        }
    }, [isHydrated, isAuthenticated, token, user, router, fetchMetrics]);

    useEffect(() => {
        if (token && user?.role === 'ADMIN') {
            if (activeTab === 'users') fetchUsers();
            if (activeTab === 'listings') fetchListings();
            if (activeTab === 'support') fetchTickets();
        }
    }, [activeTab, userRoleFilter, listingStatusFilter, ticketStatusFilter, token, user?.role]);

    useEffect(() => {
        if (!socket || user?.role !== 'ADMIN') return;
        const onSupportUpdated = () => {
            if (activeTab === 'support') fetchTickets();
        };
        socket.on('support:updated', onSupportUpdated);
        return () => {
            socket.off('support:updated', onSupportUpdated);
        };
    }, [socket, user?.role, activeTab, fetchTickets]);

    const handleTabChange = (nextTab: AdminTab) => {
        setActiveTab(nextTab);
        router.replace(`/admin?tab=${nextTab}`, { scroll: false });
    };

    const handleUpdateTicket = async (ticketId: string, nextStatus: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED') => {
        if (!token) return;
        setSavingTicketId(ticketId);
        try {
            const adminResponse = replyDrafts[ticketId];
            await axios.patch(
                '/api/support',
                { ticketId, status: nextStatus, adminResponse },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            toast.success(`Support ticket marked ${nextStatus.replace('_', ' ')} & submitter notified.`);
            fetchTickets();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to update support ticket');
        } finally {
            setSavingTicketId(null);
        }
    };

    const handleToggleVerifyUser = async (userId: string, currentStatus: boolean) => {
        try {
            await axios.patch(
                '/api/admin/users',
                { userId, isVerified: !currentStatus },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            toast.success(!currentStatus ? 'Partner verified! Live notification sent.' : 'Verification status revoked.');
            fetchUsers();
            fetchMetrics();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to update verification');
        }
    };

    const handleDeleteUser = async (userId: string) => {
        try {
            await axios.delete(`/api/admin/users?userId=${userId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            toast.success('Account removed from platform.');
            setConfirmDeleteUserId(null);
            fetchUsers();
            fetchMetrics();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to delete user');
        }
    };

    const handleDeleteListing = async (listingId: string) => {
        try {
            await axios.delete(`/api/admin/listings?listingId=${listingId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            toast.success('Listing moderated and purged.');
            setConfirmDeleteListingId(null);
            fetchListings();
            fetchMetrics();
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to moderate listing');
        }
    };

    if (!isHydrated || loading) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-purple-600"></div>
            </div>
        );
    }

    if (user?.role !== 'ADMIN') {
        return (
            <div className="max-w-xl mx-auto py-16 px-4 text-center">
                <div className="w-16 h-16 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4">
                    🛡️
                </div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">Administrator Access Required</h1>
                <p className="text-sm text-gray-600 mb-6">
                    Standard accounts cannot access the governance console. Sign in using an Administrator account.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                    <Link
                        href="/admin/login"
                        className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition"
                    >
                        Admin Login
                    </Link>
                    <Link
                        href="/dashboard"
                        className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold px-6 py-2.5 rounded-xl text-sm transition"
                    >
                        Return to Dashboard
                    </Link>
                </div>
            </div>
        );
    }

    const totalCategoryCount =
        aiInsights?.summary?.categoryBreakdown?.reduce((acc: number, c: any) => acc + c.count, 0) || 0;

    return (
        <div className="max-w-7xl mx-auto py-6 sm:py-8 px-2 sm:px-6">
            {/* Header Banner */}
            <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-purple-950 text-white rounded-3xl p-6 sm:p-8 mb-8 shadow-xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1.5">
                            <span className="bg-purple-500/20 text-purple-200 text-[11px] font-bold px-3 py-1 rounded-full border border-purple-400/30">
                                🛡️ Privacy-Protected Operations Console
                            </span>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                            NourishNet Operations &amp; Governance
                        </h1>
                        <p className="text-slate-300 text-xs sm:text-sm mt-1">
                            Aggregated impact telemetry, privacy-redacted partner verification, moderation &amp; support queue.
                        </p>
                    </div>

                    <button
                        onClick={fetchMetrics}
                        className="bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-4 py-2.5 rounded-xl backdrop-blur transition flex items-center gap-1.5 self-start md:self-auto"
                    >
                        <span>🔄</span> Refresh Live Telemetry
                    </button>
                </div>

                {/* Tab Navigation */}
                <div className="flex gap-2 mt-6 sm:mt-8 border-t border-slate-800 pt-4 overflow-x-auto pb-1">
                    <button
                        onClick={() => handleTabChange('metrics')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
                            activeTab === 'metrics'
                                ? 'bg-purple-600 text-white shadow-md'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                    >
                        <span>📊</span> Impact &amp; AI Analytics
                    </button>
                    <button
                        onClick={() => handleTabChange('users')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
                            activeTab === 'users'
                                ? 'bg-purple-600 text-white shadow-md'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                    >
                        <span>👥</span> Partner Governance
                    </button>
                    <button
                        onClick={() => handleTabChange('listings')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
                            activeTab === 'listings'
                                ? 'bg-purple-600 text-white shadow-md'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                    >
                        <span>🍲</span> Listing Moderation
                    </button>
                    <button
                        onClick={() => handleTabChange('support')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 ${
                            activeTab === 'support'
                                ? 'bg-purple-600 text-white shadow-md'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                    >
                        <span>🎫</span> Support Tickets
                    </button>
                </div>
            </div>

            {/* TAB 1: METRICS, AI INSIGHTS & IMPACT */}
            {activeTab === 'metrics' && metrics && (
                <div className="space-y-8 animate-fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200/80 rounded-3xl p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-3xl">🍲</span>
                                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
                                    Landfill Diversion
                                </span>
                            </div>
                            <h3 className="text-3xl font-extrabold text-emerald-900">
                                {metrics.impact.foodSavedKg} <span className="text-lg font-bold">kg</span>
                            </h3>
                            <p className="text-xs text-emerald-700 mt-1 font-medium">Total Surplus Food Rescued</p>
                        </div>

                        <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200/80 rounded-3xl p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-3xl">🍽️</span>
                                <span className="text-xs font-bold uppercase tracking-wider text-blue-800 bg-blue-100 px-2.5 py-1 rounded-full">
                                    Nutrition Given
                                </span>
                            </div>
                            <h3 className="text-3xl font-extrabold text-blue-900">
                                {metrics.impact.mealsProvided.toLocaleString()} <span className="text-lg font-bold">meals</span>
                            </h3>
                            <p className="text-xs text-blue-700 mt-1 font-medium">Estimated Meals Provided</p>
                        </div>

                        <div className="bg-gradient-to-br from-teal-50 to-cyan-50 border border-teal-200/80 rounded-3xl p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-3xl">🌍</span>
                                <span className="text-xs font-bold uppercase tracking-wider text-teal-800 bg-teal-100 px-2.5 py-1 rounded-full">
                                    Climate Impact
                                </span>
                            </div>
                            <h3 className="text-3xl font-extrabold text-teal-900">
                                {metrics.impact.carbonOffsetKg} <span className="text-lg font-bold">kg CO₂e</span>
                            </h3>
                            <p className="text-xs text-teal-700 mt-1 font-medium">Greenhouse Emissions Mitigated</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 block mb-2">
                                Platform Accounts
                            </span>
                            <div className="flex items-baseline justify-between">
                                <span className="text-3xl font-extrabold text-gray-900">{metrics.users.total}</span>
                                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                                    {metrics.users.verified} Verified
                                </span>
                            </div>
                            <div className="mt-3 text-xs text-gray-500 space-y-1 pt-3 border-t border-gray-50">
                                <div className="flex justify-between">
                                    <span>Individuals:</span> <b>{metrics.users.individuals}</b>
                                </div>
                                <div className="flex justify-between">
                                    <span>Businesses:</span> <b>{metrics.users.businesses}</b>
                                </div>
                                <div className="flex justify-between">
                                    <span>NGOs / Shelters:</span> <b>{metrics.users.ngos}</b>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 block mb-2">
                                Food Listings
                            </span>
                            <div className="flex items-baseline justify-between">
                                <span className="text-3xl font-extrabold text-gray-900">{metrics.listings.total}</span>
                                <span className="text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded">
                                    {metrics.listings.available} Active
                                </span>
                            </div>
                            <div className="mt-3 text-xs text-gray-500 space-y-1 pt-3 border-t border-gray-50">
                                <div className="flex justify-between">
                                    <span>Reserved:</span> <b>{metrics.listings.reserved}</b>
                                </div>
                                <div className="flex justify-between">
                                    <span>Picked Up:</span> <b>{metrics.listings.pickedUp}</b>
                                </div>
                                <div className="flex justify-between">
                                    <span>Expired:</span> <b>{metrics.listings.expired || 0}</b>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 block mb-2">
                                Requisitions
                            </span>
                            <div className="flex items-baseline justify-between">
                                <span className="text-3xl font-extrabold text-gray-900">{metrics.requests.total}</span>
                                <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                                    {metrics.requests.completed} Completed
                                </span>
                            </div>
                            <div className="mt-3 text-xs text-gray-500 space-y-1 pt-3 border-t border-gray-50">
                                <div className="flex justify-between">
                                    <span>Pending:</span> <b>{metrics.requests.pending}</b>
                                </div>
                                <div className="flex justify-between">
                                    <span>Accepted:</span> <b>{metrics.requests.accepted}</b>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 block mb-2">
                                Community Trust Index
                            </span>
                            <div className="flex items-baseline justify-between">
                                <span className="text-3xl font-extrabold text-amber-500">
                                    ★ {metrics.trust.platformAvgRating > 0 ? metrics.trust.platformAvgRating.toFixed(1) : 'New'}
                                </span>
                                <span className="text-xs font-medium text-gray-500">
                                    {metrics.trust.totalReviews} Reviews
                                </span>
                            </div>
                            <div className="mt-3 text-xs text-gray-500 pt-3 border-t border-gray-50">
                                <p className="text-emerald-700 font-medium">
                                    Verified peer ratings aggregated across completed pickups.
                                </p>
                            </div>
                        </div>
                    </div>

                    {aiInsights && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                                <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                                    <span>✨</span> AI Operational Intelligence
                                </h3>
                                <div className="space-y-3">
                                    {aiInsights.insights?.map((ins: any, idx: number) => (
                                        <div
                                            key={idx}
                                            className={`p-4 rounded-2xl border ${
                                                ins.severity === 'warning'
                                                    ? 'bg-amber-50/70 border-amber-200 text-amber-950'
                                                    : ins.severity === 'success'
                                                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                                                    : 'bg-blue-50/70 border-blue-200 text-blue-950'
                                            }`}
                                        >
                                            <p className="font-bold text-sm">{ins.title}</p>
                                            <p className="text-xs mt-1 opacity-85 leading-relaxed">{ins.detail}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                                <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                                    <span>📈</span> Live Food Category Distribution
                                </h3>
                                {totalCategoryCount === 0 ? (
                                    <p className="text-sm text-gray-400 italic py-8 text-center">
                                        No category metrics recorded yet.
                                    </p>
                                ) : (
                                    <div className="space-y-3">
                                        {aiInsights.summary.categoryBreakdown.map((item: any) => {
                                            const pct = Math.round((item.count / totalCategoryCount) * 100);
                                            return (
                                                <div key={item.category} className="space-y-1">
                                                    <div className="flex justify-between text-xs font-semibold text-gray-700">
                                                        <span>{item.category.replace('_', ' ')}</span>
                                                        <span>
                                                            {item.count} ({pct}%)
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
                                                        <div
                                                            className="bg-purple-600 h-2.5 rounded-full transition-all"
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 2: PARTNER GOVERNANCE (ONLY NECESSARY OPERATIONAL DATA — PII REDACTED) */}
            {activeTab === 'users' && (
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-8 animate-fade-in">
                    <div className="mb-4 p-3 rounded-2xl bg-purple-50 border border-purple-100 text-xs text-purple-900 flex items-center gap-2">
                        <span>🔒</span>
                        <span>
                            <strong>Privacy Guard Active:</strong> Only governance-necessary fields (Partner Name, Role, City, License Status &amp; Trust Rating) are displayed. Personal phone numbers, home addresses, and raw emails remain hidden.
                        </span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                            <select
                                value={userRoleFilter}
                                onChange={(e) => setUserRoleFilter(e.target.value)}
                                className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700"
                            >
                                <option value="ALL">All Roles</option>
                                <option value="INDIVIDUAL">Individuals</option>
                                <option value="BUSINESS">Businesses</option>
                                <option value="NGO">NGOs &amp; Charities</option>
                                <option value="ADMIN">Administrators</option>
                            </select>

                            <input
                                type="text"
                                placeholder="Search partner or organization name..."
                                value={userSearch}
                                onChange={(e) => setUserSearch(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && fetchUsers()}
                                className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 text-xs text-gray-800 placeholder-gray-400 w-full sm:w-64"
                            />

                            <button
                                onClick={fetchUsers}
                                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
                            >
                                Filter
                            </button>
                        </div>

                        <span className="text-xs text-gray-500 font-medium">Showing {users.length} accounts</span>
                    </div>

                    {usersLoading ? (
                        <div className="flex justify-center py-12">
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-purple-600"></div>
                        </div>
                    ) : users.length === 0 ? (
                        <div className="text-center py-12 text-gray-400 text-sm">No accounts matched your filter.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs text-gray-700">
                                <thead>
                                    <tr className="border-b border-gray-200 bg-gray-50/50 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                        <th className="py-3 px-4">Partner / Organization</th>
                                        <th className="py-3 px-4">Role &amp; City</th>
                                        <th className="py-3 px-4">Credential Check</th>
                                        <th className="py-3 px-4">Trust Score</th>
                                        <th className="py-3 px-4">Status</th>
                                        <th className="py-3 px-4 text-right">Governance Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {users.map((u) => (
                                        <tr key={u._id} className="hover:bg-gray-50/80 transition">
                                            <td className="py-3.5 px-4">
                                                <div className="font-bold text-gray-900">
                                                    {u.organizationName || u.name}
                                                </div>
                                                <div className="text-gray-400 text-[11px] font-mono">
                                                    {u.maskedContact}
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <span
                                                    className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                                                        u.role === 'ADMIN'
                                                            ? 'bg-purple-100 text-purple-700'
                                                            : u.role === 'BUSINESS'
                                                            ? 'bg-blue-100 text-blue-700'
                                                            : u.role === 'NGO'
                                                            ? 'bg-amber-100 text-amber-700'
                                                            : 'bg-gray-100 text-gray-700'
                                                    }`}
                                                >
                                                    {u.role}
                                                </span>
                                                <div className="text-[11px] text-gray-500 mt-1">📍 {u.city}</div>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                {u.hasLicenseOnFile ? (
                                                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                                        ✓ Document Submitted
                                                    </span>
                                                ) : (
                                                    <span className="text-[11px] text-gray-400 italic">No Doc Required / Pending</span>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <span className="font-bold text-amber-500">
                                                    ★ {u.avgRating > 0 ? u.avgRating.toFixed(1) : '-'}
                                                </span>
                                                <span className="text-gray-400 text-[10px] block">
                                                    ({u.reviewCount || 0} reviews)
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                {u.isVerified ? (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                                                        ✓ Verified
                                                    </span>
                                                ) : (
                                                    <span className="text-[11px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                                                        Unverified
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 text-right space-x-2 whitespace-nowrap">
                                                <button
                                                    onClick={() => handleToggleVerifyUser(u._id, u.isVerified)}
                                                    className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                                                        u.isVerified
                                                            ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                                                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                                    }`}
                                                >
                                                    {u.isVerified ? 'Revoke' : 'Verify Partner'}
                                                </button>
                                                {u.role !== 'ADMIN' &&
                                                    (confirmDeleteUserId === u._id ? (
                                                        <span className="inline-flex items-center gap-1">
                                                            <button
                                                                onClick={() => handleDeleteUser(u._id)}
                                                                className="px-2.5 py-1 bg-red-600 text-white rounded-lg text-xs font-bold"
                                                            >
                                                                Confirm
                                                            </button>
                                                            <button
                                                                onClick={() => setConfirmDeleteUserId(null)}
                                                                className="px-2 py-1 bg-gray-100 text-gray-600 rounded-lg text-xs"
                                                            >
                                                                Cancel
                                                            </button>
                                                        </span>
                                                    ) : (
                                                        <button
                                                            onClick={() => setConfirmDeleteUserId(u._id)}
                                                            className="px-2.5 py-1 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-bold transition"
                                                        >
                                                            Remove
                                                        </button>
                                                    ))}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: LISTING MODERATION */}
            {activeTab === 'listings' && (
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-8 animate-fade-in">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                        <div className="flex items-center gap-3">
                            <select
                                value={listingStatusFilter}
                                onChange={(e) => setListingStatusFilter(e.target.value)}
                                className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700"
                            >
                                <option value="ALL">All Statuses</option>
                                <option value="AVAILABLE">Available</option>
                                <option value="RESERVED">Reserved</option>
                                <option value="PICKED_UP">Picked Up</option>
                                <option value="EXPIRED">Expired</option>
                            </select>

                            <button
                                onClick={fetchListings}
                                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
                            >
                                Refresh
                            </button>
                        </div>

                        <span className="text-xs text-gray-500 font-medium">Showing {listings.length} listings</span>
                    </div>

                    {listingsLoading ? (
                        <div className="flex justify-center py-12">
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-purple-600"></div>
                        </div>
                    ) : listings.length === 0 ? (
                        <div className="text-center py-12 text-gray-400 text-sm">No listings found.</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs text-gray-700">
                                <thead>
                                    <tr className="border-b border-gray-200 bg-gray-50/50 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                        <th className="py-3 px-4">Food Item</th>
                                        <th className="py-3 px-4">Donor Partner</th>
                                        <th className="py-3 px-4">Category</th>
                                        <th className="py-3 px-4">Quantity</th>
                                        <th className="py-3 px-4">Expiry</th>
                                        <th className="py-3 px-4">Status</th>
                                        <th className="py-3 px-4 text-right">Moderation</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {listings.map((item) => (
                                        <tr key={item._id} className="hover:bg-gray-50/80 transition">
                                            <td className="py-3.5 px-4">
                                                <Link
                                                    href={`/listings/${item._id}`}
                                                    target="_blank"
                                                    className="font-bold text-gray-900 hover:text-emerald-700 flex items-center gap-1.5"
                                                >
                                                    {item.title} ↗
                                                </Link>
                                                <div className="text-gray-400 text-[10px]">
                                                    Posted: {new Date(item.createdAt).toLocaleDateString()}
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <div className="font-medium text-gray-800">
                                                    {item.donorId?.organizationName || item.donorId?.name || 'Unknown'}
                                                </div>
                                                <div className="text-gray-400 text-[10px]">
                                                    {item.donorId?.role || 'DONOR'} {item.donorId?.isVerified ? '• ✓ Verified' : ''}
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded font-bold text-[10px]">
                                                    {(item.category || 'OTHER').replace('_', ' ')}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 font-semibold text-gray-800">{item.quantity}</td>
                                            <td className="py-3.5 px-4 text-gray-500">
                                                {new Date(item.expiryDate).toLocaleDateString()}
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <span
                                                    className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                                                        item.status === 'AVAILABLE'
                                                            ? 'bg-green-100 text-green-700'
                                                            : item.status === 'RESERVED'
                                                            ? 'bg-amber-100 text-amber-700'
                                                            : item.status === 'PICKED_UP'
                                                            ? 'bg-blue-100 text-blue-700'
                                                            : 'bg-gray-100 text-gray-600'
                                                    }`}
                                                >
                                                    {item.status}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                {confirmDeleteListingId === item._id ? (
                                                    <span className="inline-flex items-center gap-1">
                                                        <button
                                                            onClick={() => handleDeleteListing(item._id)}
                                                            className="px-2.5 py-1 bg-red-600 text-white rounded-lg text-xs font-bold"
                                                        >
                                                            Confirm Purge
                                                        </button>
                                                        <button
                                                            onClick={() => setConfirmDeleteListingId(null)}
                                                            className="px-2 py-1 bg-gray-100 text-gray-600 rounded-lg text-xs"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </span>
                                                ) : (
                                                    <button
                                                        onClick={() => setConfirmDeleteListingId(item._id)}
                                                        className="px-3 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-bold transition"
                                                    >
                                                        Moderate &amp; Delete
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 4: SUPPORT TICKETS */}
            {activeTab === 'support' && (
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-8 animate-fade-in">
                    <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                        <div className="flex items-center gap-3">
                            <select
                                value={ticketStatusFilter}
                                onChange={(e) => setTicketStatusFilter(e.target.value)}
                                className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-700"
                            >
                                <option value="ALL">All Ticket Statuses</option>
                                <option value="OPEN">Open</option>
                                <option value="IN_PROGRESS">In Progress</option>
                                <option value="RESOLVED">Resolved</option>
                            </select>
                            <button
                                onClick={fetchTickets}
                                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl transition"
                            >
                                Refresh
                            </button>
                        </div>
                        <span className="text-xs text-gray-500 font-medium">Showing {tickets.length} tickets</span>
                    </div>

                    {ticketsLoading ? (
                        <div className="flex justify-center py-12">
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-purple-600"></div>
                        </div>
                    ) : tickets.length === 0 ? (
                        <div className="text-center py-12 text-gray-400 text-sm">
                            No support tickets found matching this filter.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {tickets.map((t) => (
                                <div key={t._id} className="p-5 rounded-2xl border border-gray-200 bg-gray-50/50 space-y-3">
                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="font-bold text-sm text-gray-900">{t.subject}</h3>
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-200 text-gray-700">
                                                    {(t.category || 'GENERAL').replace('_', ' ')}
                                                </span>
                                                <span
                                                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                                        t.priority === 'HIGH'
                                                            ? 'bg-red-100 text-red-700'
                                                            : t.priority === 'MEDIUM'
                                                            ? 'bg-amber-100 text-amber-700'
                                                            : 'bg-blue-100 text-blue-700'
                                                    }`}
                                                >
                                                    {t.priority} PRIORITY
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-1">
                                                From: <strong>{t.name}</strong> • {new Date(t.createdAt).toLocaleString()}
                                            </p>
                                        </div>

                                        <span
                                            className={`text-[11px] font-bold px-3 py-1 rounded-full uppercase ${
                                                t.status === 'RESOLVED'
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : t.status === 'IN_PROGRESS'
                                                    ? 'bg-blue-100 text-blue-800'
                                                    : 'bg-amber-100 text-amber-800'
                                            }`}
                                        >
                                            {t.status.replace('_', ' ')}
                                        </span>
                                    </div>

                                    <p className="text-xs text-gray-700 bg-white p-3.5 rounded-xl border border-gray-100">
                                        {t.message}
                                    </p>

                                    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center pt-1">
                                        <input
                                            type="text"
                                            value={replyDrafts[t._id] ?? t.adminResponse ?? ''}
                                            onChange={(e) =>
                                                setReplyDrafts((prev) => ({ ...prev, [t._id]: e.target.value }))
                                            }
                                            placeholder="Write official admin response (emails user via Nodemailer)..."
                                            className="flex-1 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs text-gray-800 focus:outline-none focus:border-purple-500"
                                        />
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                disabled={savingTicketId === t._id}
                                                onClick={() => handleUpdateTicket(t._id, 'IN_PROGRESS')}
                                                className="flex-1 sm:flex-none px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
                                            >
                                                In Progress
                                            </button>
                                            <button
                                                type="button"
                                                disabled={savingTicketId === t._id}
                                                onClick={() => handleUpdateTicket(t._id, 'RESOLVED')}
                                                className="flex-1 sm:flex-none px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
                                            >
                                                ✓ Reply &amp; Resolve
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function AdminPortalPage() {
    return (
        <Suspense
            fallback={
                <div className="flex justify-center items-center min-h-[60vh]">
                    <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-purple-600"></div>
                </div>
            }
        >
            <AdminPortalContent />
        </Suspense>
    );
}
