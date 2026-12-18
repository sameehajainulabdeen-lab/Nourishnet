'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useSocket } from '@/components/SocketProvider';

interface ImpactStats {
    totalUsers: number;
    verifiedPartners: number;
    availableListingsCount: number;
    completedDonationsCount: number;
    completedRequestsCount: number;
    totalReviews: number;
    avgTrustRating: number;
    foodSavedKg: number;
    mealsProvided: number;
    carbonOffsetKg: number;
}

interface InsightItem {
    severity: 'success' | 'warning' | 'info';
    title: string;
    detail: string;
}

export default function Home() {
    const { isAuthenticated } = useSelector((state: RootState) => state.auth);
    const { socket } = useSocket();

    const [stats, setStats] = useState<ImpactStats | null>(null);
    const [recentListings, setRecentListings] = useState<any[]>([]);
    const [insights, setInsights] = useState<InsightItem[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchLiveHomeData = useCallback(async () => {
        try {
            const [impactRes, insightsRes] = await Promise.all([
                axios.get('/api/impact'),
                axios.get('/api/ai/insights'),
            ]);
            setStats(impactRes.data.stats || null);
            setRecentListings(impactRes.data.recentListings || []);
            setInsights(insightsRes.data.insights || []);
        } catch (err) {
            console.error('Failed to fetch live home data:', err);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchLiveHomeData();
    }, [fetchLiveHomeData]);

    // Real-time Socket.IO auto-refresh whenever listings or impact metrics change
    useEffect(() => {
        if (!socket) return;
        const handleRefresh = () => {
            fetchLiveHomeData();
        };
        socket.on('impact:updated', handleRefresh);
        socket.on('listing:updated', handleRefresh);
        return () => {
            socket.off('impact:updated', handleRefresh);
            socket.off('listing:updated', handleRefresh);
        };
    }, [socket, fetchLiveHomeData]);

    return (
        <div className="flex flex-col items-center space-y-16 pb-10">
            {/* Hero Section */}
            <section className="w-full py-16 md:py-24 px-6 flex flex-col items-center justify-center text-center relative overflow-hidden bg-gradient-to-br from-emerald-50 via-white to-teal-50 rounded-3xl mt-2 border border-emerald-100/70 shadow-sm">
                <div className="absolute top-0 left-0 w-72 h-72 bg-emerald-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 -translate-x-1/2 -translate-y-1/2 animate-blob"></div>
                <div className="absolute bottom-0 right-0 w-72 h-72 bg-teal-300 rounded-full mix-blend-multiply filter blur-3xl opacity-20 translate-x-1/2 translate-y-1/2 animate-blob animation-delay-2000"></div>

                <div className="z-10 max-w-4xl">
                    <span className="inline-flex items-center gap-2 py-1.5 px-4 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold mb-6 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                        Live Real-Time AI Food Redistribution Network
                    </span>
                    <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold text-gray-900 mb-6 tracking-tight leading-tight">
                        Share Food, <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-500">
                            Rescue Communities.
                        </span>
                    </h1>
                    <p className="text-lg md:text-xl text-gray-600 mb-10 max-w-2xl mx-auto leading-relaxed">
                        Connect surplus food from kitchens, bakeries, and households directly to nearby charities and families using live geolocation, AI safety matching, and instant Socket.IO coordination.
                    </p>

                    <div className="flex flex-col sm:flex-row gap-4 justify-center">
                        <Link
                            href={isAuthenticated ? '/listings/create' : '/register'}
                            className="px-8 py-4 bg-emerald-600 text-white rounded-full text-base font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
                        >
                            {isAuthenticated ? '+ Donate Surplus Food' : 'Join NourishNet Free'}
                        </Link>
                        <Link
                            href="/listings"
                            className="px-8 py-4 bg-white text-emerald-700 border border-emerald-200 rounded-full text-base font-bold shadow-sm hover:bg-emerald-50 hover:shadow-md hover:-translate-y-0.5 transition-all duration-300"
                        >
                            Explore Live Donations ({stats ? stats.availableListingsCount : '…'})
                        </Link>
                    </div>
                </div>
            </section>

            {/* Live Database Environmental Impact Metrics */}
            <section className="w-full max-w-6xl">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
                    <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                            Real-Time MongoDB Telemetry
                        </span>
                        <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 mt-1">
                            Live Community Impact
                        </h2>
                    </div>
                    <span className="text-xs text-gray-400">
                        Automatically synced with verified handover completions
                    </span>
                </div>

                {loading ? (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {[1, 2, 3, 4].map((n) => (
                            <div key={n} className="h-32 bg-white rounded-3xl border border-gray-100 animate-pulse" />
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
                        <div className="bg-white p-6 rounded-3xl border border-emerald-100 shadow-sm hover:shadow-md transition">
                            <span className="text-2xl mb-2 block">🍲</span>
                            <p className="text-3xl font-extrabold text-emerald-700">
                                {stats?.foodSavedKg ?? 0} <span className="text-base font-bold">kg</span>
                            </p>
                            <p className="text-xs text-gray-500 font-medium mt-1">Surplus Food Rescued</p>
                        </div>
                        <div className="bg-white p-6 rounded-3xl border border-blue-100 shadow-sm hover:shadow-md transition">
                            <span className="text-2xl mb-2 block">🍽️</span>
                            <p className="text-3xl font-extrabold text-blue-700">
                                {(stats?.mealsProvided ?? 0).toLocaleString()}
                            </p>
                            <p className="text-xs text-gray-500 font-medium mt-1">Nutritious Meals Provided</p>
                        </div>
                        <div className="bg-white p-6 rounded-3xl border border-teal-100 shadow-sm hover:shadow-md transition">
                            <span className="text-2xl mb-2 block">🌍</span>
                            <p className="text-3xl font-extrabold text-teal-700">
                                {stats?.carbonOffsetKg ?? 0} <span className="text-base font-bold">kg</span>
                            </p>
                            <p className="text-xs text-gray-500 font-medium mt-1">CO₂e Emissions Prevented</p>
                        </div>
                        <div className="bg-white p-6 rounded-3xl border border-amber-100 shadow-sm hover:shadow-md transition">
                            <span className="text-2xl mb-2 block">🤝</span>
                            <p className="text-3xl font-extrabold text-gray-900">
                                {stats?.totalUsers ?? 0}
                            </p>
                            <p className="text-xs text-gray-500 font-medium mt-1">
                                Members ({stats?.verifiedPartners ?? 0} Verified Partners)
                            </p>
                        </div>
                    </div>
                )}
            </section>

            {/* AI Community Pulse */}
            {insights.length > 0 && (
                <section className="w-full max-w-6xl">
                    <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-teal-950 text-white rounded-3xl p-7 shadow-xl">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                            <div className="flex items-center gap-2.5">
                                <span className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-lg">
                                    ✨
                                </span>
                                <div>
                                    <h3 className="font-bold text-lg">NourishNet AI Live Operational Pulse</h3>
                                    <p className="text-xs text-emerald-200/80">
                                        Generated dynamically from live inventory, expiry windows, and fulfillment queues
                                    </p>
                                </div>
                            </div>
                            <Link
                                href="/listings"
                                className="text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 py-2 rounded-xl transition self-start sm:self-auto"
                            >
                                View AI Smart Matches &rarr;
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {insights.slice(0, 3).map((ins, i) => (
                                <div
                                    key={i}
                                    className="bg-white/10 backdrop-blur border border-white/10 rounded-2xl p-4"
                                >
                                    <span
                                        className={`inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full mb-2 ${
                                            ins.severity === 'warning'
                                                ? 'bg-amber-400/20 text-amber-200'
                                                : ins.severity === 'success'
                                                ? 'bg-emerald-400/20 text-emerald-200'
                                                : 'bg-blue-400/20 text-blue-200'
                                        }`}
                                    >
                                        {ins.severity}
                                    </span>
                                    <h4 className="font-bold text-sm text-white mb-1">{ins.title}</h4>
                                    <p className="text-xs text-slate-300 leading-relaxed">{ins.detail}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* Live Available Food Listings Preview */}
            <section className="w-full max-w-6xl">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                            Fresh From Database
                        </span>
                        <h2 className="text-2xl md:text-3xl font-extrabold text-gray-900 mt-1">
                            Latest Available Food Surplus
                        </h2>
                    </div>
                    <Link
                        href="/listings"
                        className="text-sm font-bold text-emerald-600 hover:text-emerald-700 hover:underline"
                    >
                        View All &rarr;
                    </Link>
                </div>

                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        {[1, 2, 3].map((n) => (
                            <div key={n} className="h-72 bg-white rounded-3xl border border-gray-100 animate-pulse" />
                        ))}
                    </div>
                ) : recentListings.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-12 text-center">
                        <span className="text-4xl block mb-3">🥗</span>
                        <h3 className="font-bold text-gray-800 text-lg mb-1">No Active Surplus Listings Right Now</h3>
                        <p className="text-sm text-gray-500 mb-5">
                            Have extra fresh food from your home, bakery, or event? Share it with your community in seconds.
                        </p>
                        <Link
                            href="/listings/create"
                            className="inline-block bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl text-sm transition"
                        >
                            + Post First Food Listing
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {recentListings.map((item) => (
                            <Link
                                key={item._id}
                                href={`/listings/${item._id}`}
                                className="group bg-white rounded-3xl border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col"
                            >
                                <div className="h-44 bg-gray-100 relative overflow-hidden">
                                    {item.imageUrls && item.imageUrls.length > 0 ? (
                                        <img
                                            src={item.imageUrls[0]}
                                            alt={item.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-5xl bg-emerald-50/50">
                                            🍲
                                        </div>
                                    )}
                                    <span className="absolute top-3 left-3 bg-white/95 text-emerald-800 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase">
                                        {(item.category || 'OTHER').replace('_', ' ')}
                                    </span>
                                    <span className="absolute top-3 right-3 bg-emerald-600 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                                        {item.quantity}
                                    </span>
                                </div>
                                <div className="p-5 flex-1 flex flex-col">
                                    <h3 className="font-bold text-gray-900 text-lg group-hover:text-emerald-600 transition line-clamp-1 mb-1">
                                        {item.title}
                                    </h3>
                                    <p className="text-xs text-gray-500 line-clamp-2 mb-4">
                                        {item.description || 'Fresh surplus available for prompt local collection.'}
                                    </p>
                                    <div className="mt-auto pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                                        <span className="font-medium text-gray-700 flex items-center gap-1">
                                            👤 {item.donorId?.organizationName || item.donorId?.name || 'Donor'}
                                            {item.donorId?.isVerified && (
                                                <span className="text-emerald-600 font-bold" title="Verified Partner">
                                                    ✓
                                                </span>
                                            )}
                                        </span>
                                        <span className="text-red-600 font-semibold">
                                            Exp: {new Date(item.expiryDate).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
