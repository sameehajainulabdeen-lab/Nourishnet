'use client';

import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import MapView from '@/components/MapView';
import { useSocket } from '@/components/SocketProvider';
import { toast } from 'react-toastify';

interface FoodListing {
    _id: string;
    title: string;
    description: string;
    category?: string;
    dietaryTags?: string[];
    quantity: string;
    expiryDate: string;
    status: string;
    imageUrls?: string[];
    pickupLocation?: {
        type: string;
        coordinates: [number, number];
    };
    donorId: {
        _id: string;
        name: string;
        organizationName?: string;
        isVerified?: boolean;
        avgRating?: number;
        address?: { city?: string; state?: string };
    };
    aiMatch?: {
        matchScore: number;
        distanceKm: number | null;
        hoursLeft: number;
        estimatedMeals: number;
        reasons: string[];
    };
}

const CATEGORIES = [
    { value: 'ALL', label: 'All Foods' },
    { value: 'BAKERY', label: '🥖 Bakery' },
    { value: 'PRODUCE', label: '🥬 Produce' },
    { value: 'COOKED_MEALS', label: '🍛 Cooked Meals' },
    { value: 'DAIRY', label: '🧀 Dairy' },
    { value: 'PACKAGED', label: '📦 Packaged' },
    { value: 'BEVERAGES', label: '🧃 Beverages' },
    { value: 'OTHER', label: '🍽️ Other' },
];

const DIETARY_FILTERS = [
    { value: 'ALL', label: 'All Diets' },
    { value: 'VEGETARIAN', label: 'Vegetarian' },
    { value: 'VEGAN', label: 'Vegan' },
    { value: 'HALAL', label: 'Halal' },
    { value: 'GLUTEN_FREE', label: 'Gluten Free' },
];

export default function ListingsPage() {
    const [listings, setListings] = useState<FoodListing[]>([]);
    const [aiMatches, setAiMatches] = useState<FoodListing[]>([]);
    const [showAiPanel, setShowAiPanel] = useState(true);

    const { token, isAuthenticated, user } = useSelector((state: RootState) => state.auth);
    const { socket } = useSocket();
    const router = useRouter();
    const [loading, setLoading] = useState(true);

    // Search and filter states
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('AVAILABLE');
    const [categoryFilter, setCategoryFilter] = useState('ALL');
    const [dietaryFilter, setDietaryFilter] = useState('ALL');
    const [radius, setRadius] = useState('15');
    const [userCoords, setUserCoords] = useState<[number, number] | null>(null);
    const [geoEnabled, setGeoEnabled] = useState(false);
    const [geoStatus, setGeoStatus] = useState('');
    const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
    const [requestingId, setRequestingId] = useState<string | null>(null);

    const fetchListings = useCallback(
        async (overrideCoords?: [number, number] | null, overrideSearch?: string) => {
            try {
                setLoading(true);
                const params = new URLSearchParams();
                if (statusFilter !== 'ALL') params.append('status', statusFilter);
                if (categoryFilter !== 'ALL') params.append('category', categoryFilter);
                if (dietaryFilter !== 'ALL') params.append('dietary', dietaryFilter);

                const q = overrideSearch !== undefined ? overrideSearch : searchTerm;
                if (q.trim()) params.append('q', q.trim());

                const coords = overrideCoords !== undefined ? overrideCoords : userCoords;
                if (coords) {
                    params.append('lng', coords[0].toString());
                    params.append('lat', coords[1].toString());
                    params.append('radius', radius);
                }

                const res = await axios.get(`/api/listings?${params.toString()}`);
                setListings(res.data);
            } catch (err) {
                console.error(err);
                toast.error('Failed to fetch food listings.');
            } finally {
                setLoading(false);
            }
        },
        [statusFilter, categoryFilter, dietaryFilter, searchTerm, userCoords, radius]
    );

    const fetchAiRecommendations = useCallback(
        async (coords?: [number, number] | null) => {
            try {
                const params = new URLSearchParams();
                const targetCoords = coords !== undefined ? coords : userCoords;
                if (targetCoords) {
                    params.append('lng', targetCoords[0].toString());
                    params.append('lat', targetCoords[1].toString());
                }
                const res = await axios.get(`/api/ai/recommendations?${params.toString()}`, {
                    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                });
                setAiMatches(res.data.recommendations || []);
            } catch {
                // Non-critical if AI endpoint temporarily unavailable
            }
        },
        [token, userCoords]
    );

    useEffect(() => {
        fetchListings();
    }, [statusFilter, categoryFilter, dietaryFilter]);

    useEffect(() => {
        fetchAiRecommendations();
    }, [token]);

    // Live Socket.IO feed sync
    useEffect(() => {
        if (!socket) return;
        const onListingUpdated = () => {
            fetchListings();
            fetchAiRecommendations();
        };
        socket.on('listing:updated', onListingUpdated);
        return () => {
            socket.off('listing:updated', onListingUpdated);
        };
    }, [socket, fetchListings, fetchAiRecommendations]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        fetchListings();
    };

    const handleClearFilters = () => {
        setSearchTerm('');
        setUserCoords(null);
        setGeoEnabled(false);
        setGeoStatus('');
        setStatusFilter('AVAILABLE');
        setCategoryFilter('ALL');
        setDietaryFilter('ALL');
        fetchListings(null, '');
        fetchAiRecommendations(null);
    };

    const handleEnableLocation = () => {
        if (!navigator.geolocation) {
            setGeoStatus('Geolocation not supported by your browser.');
            toast.error('Geolocation is not supported by your browser.');
            return;
        }
        setGeoStatus('Acquiring your location...');
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const coords: [number, number] = [
                    parseFloat(pos.coords.longitude.toFixed(6)),
                    parseFloat(pos.coords.latitude.toFixed(6)),
                ];
                setUserCoords(coords);
                setGeoEnabled(true);
                setGeoStatus(`Active: within ${radius} km of your GPS location`);
                fetchListings(coords);
                fetchAiRecommendations(coords);
                toast.success(`Filtering listings within ${radius} km of your GPS location`);
            },
            (err) => {
                setGeoStatus(`Location error: ${err.message}`);
                setGeoEnabled(false);
                toast.error(`Location unavailable: ${err.message}`);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    };

    const handleRequest = async (id: string) => {
        if (!isAuthenticated || !token) {
            toast.info('Please sign in to request food donations.');
            return;
        }
        setRequestingId(id);
        try {
            await axios.post(
                `/api/listings/${id}/requests`,
                { message: 'I would like to request this food.' },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            toast.success('Food request dispatched to the donor!');
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to submit request');
        } finally {
            setRequestingId(null);
        }
    };

    return (
        <div className="max-w-7xl mx-auto px-2 sm:px-4 py-6">
            {/* Header Banner */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">Available Food</h1>
                    <p className="text-gray-500 mt-1 text-sm">
                        Real-time local food surplus with AI matching, category filters, and GPS proximity search.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="bg-gray-100 p-1 rounded-2xl flex items-center">
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                                viewMode === 'grid' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            📋 Card Grid
                        </button>
                        <button
                            onClick={() => setViewMode('map')}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                                viewMode === 'map' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-900'
                            }`}
                        >
                            🗺️ Map View
                        </button>
                    </div>

                    {isAuthenticated && (
                        <Link
                            href="/listings/create"
                            className="px-5 py-2.5 bg-emerald-600 text-white rounded-full font-semibold shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all text-sm"
                        >
                            + Donate Food
                        </Link>
                    )}
                </div>
            </div>

            {/* AI Smart Matches Recommendations Panel */}
            {aiMatches.length > 0 && (
                <div className="mb-8 bg-gradient-to-r from-slate-900 via-emerald-950 to-teal-950 text-white rounded-3xl p-6 shadow-xl">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2.5">
                            <span className="text-xl">✨</span>
                            <div>
                                <h2 className="font-bold text-base">AI Smart Food Matches</h2>
                                <p className="text-[11px] text-emerald-200/80">
                                    Ranked dynamically by expiry urgency, proximity, donor trust, and your role capacity
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowAiPanel(!showAiPanel)}
                            className="text-xs font-bold bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-xl transition"
                        >
                            {showAiPanel ? 'Hide' : 'Show'}
                        </button>
                    </div>

                    {showAiPanel && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {aiMatches.slice(0, 3).map((match) => (
                                <Link
                                    key={match._id}
                                    href={`/listings/${match._id}`}
                                    className="bg-white/10 hover:bg-white/15 border border-white/15 rounded-2xl p-4 transition flex flex-col justify-between"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-2">
                                            <span className="bg-emerald-400 text-slate-950 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                                                {match.aiMatch?.matchScore}% AI Match
                                            </span>
                                            <span className="text-[11px] text-emerald-200 font-semibold">
                                                ~{match.aiMatch?.estimatedMeals} meals
                                            </span>
                                        </div>
                                        <h3 className="font-bold text-sm text-white line-clamp-1 mb-1">{match.title}</h3>
                                        <p className="text-[11px] text-slate-300 mb-2">
                                            {match.donorId?.organizationName || match.donorId?.name} • {match.quantity}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap gap-1 pt-2 border-t border-white/10">
                                        {match.aiMatch?.reasons.map((reason, idx) => (
                                            <span
                                                key={idx}
                                                className="text-[10px] bg-white/10 text-emerald-100 px-2 py-0.5 rounded-md"
                                            >
                                                {reason}
                                            </span>
                                        ))}
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Search & Filter Toolbar */}
            <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-md mb-8 space-y-4">
                <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-3">
                    <div className="flex-1 relative">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search by food name, ingredients, or description..."
                            className="w-full pl-4 pr-10 py-3 rounded-2xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm text-gray-800"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchTerm('');
                                    fetchListings(undefined, '');
                                }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs font-bold"
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    <button
                        type="submit"
                        className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm shadow-md transition"
                    >
                        Search
                    </button>

                    <button
                        type="button"
                        onClick={handleEnableLocation}
                        className={`px-4 py-3 rounded-2xl font-bold text-sm border transition flex items-center justify-center gap-1.5 ${
                            geoEnabled
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : 'bg-gray-50 text-gray-700 hover:bg-gray-100 border-gray-200'
                        }`}
                    >
                        <span>📍</span>
                        <span>{geoEnabled ? 'Near Me (Active)' : 'Search Near Me'}</span>
                    </button>
                </form>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
                    {CATEGORIES.map((cat) => (
                        <button
                            key={cat.value}
                            type="button"
                            onClick={() => setCategoryFilter(cat.value)}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                                categoryFilter === cat.value
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>

                {/* Sub-Filters: Status, Dietary & Radius */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-gray-100 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="font-semibold text-gray-500">Status:</span>
                        {['AVAILABLE', 'ALL'].map((st) => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => setStatusFilter(st)}
                                className={`px-3 py-1 rounded-full font-bold transition ${
                                    statusFilter === st
                                        ? 'bg-slate-800 text-white'
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                {st === 'AVAILABLE' ? 'Available Only' : 'All Statuses'}
                            </button>
                        ))}

                        <div className="flex items-center gap-1.5 pl-2 border-l border-gray-200">
                            <span className="font-semibold text-gray-500">Diet:</span>
                            <select
                                value={dietaryFilter}
                                onChange={(e) => setDietaryFilter(e.target.value)}
                                className="px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs font-medium"
                            >
                                {DIETARY_FILTERS.map((d) => (
                                    <option key={d.value} value={d.value}>
                                        {d.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {geoEnabled && (
                            <div className="flex items-center gap-1.5 pl-2 border-l border-gray-200">
                                <span className="font-semibold text-gray-500">Radius:</span>
                                <select
                                    value={radius}
                                    onChange={(e) => {
                                        setRadius(e.target.value);
                                        if (userCoords) fetchListings(userCoords);
                                    }}
                                    className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs"
                                >
                                    <option value="5">5 km</option>
                                    <option value="15">15 km</option>
                                    <option value="30">30 km</option>
                                    <option value="50">50 km</option>
                                </select>
                            </div>
                        )}
                    </div>

                    {(searchTerm || geoEnabled || statusFilter !== 'AVAILABLE' || categoryFilter !== 'ALL' || dietaryFilter !== 'ALL') && (
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="text-emerald-600 hover:text-emerald-700 font-bold underline"
                        >
                            Reset All Filters
                        </button>
                    )}
                </div>

                {geoStatus && (
                    <div className="text-xs text-emerald-800 bg-emerald-50/80 px-3 py-1.5 rounded-xl border border-emerald-100">
                        {geoStatus}
                    </div>
                )}
            </div>

            {/* Map View Rendering */}
            {viewMode === 'map' && <MapView listings={listings} userLocation={userCoords} />}

            {/* Loading Spinner */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {[1, 2, 3].map((n) => (
                        <div key={n} className="h-96 bg-white rounded-3xl border border-gray-100 animate-pulse" />
                    ))}
                </div>
            ) : listings.length === 0 ? (
                <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-gray-300">
                    <p className="text-xl text-gray-500 font-medium mb-2">No food listings match your criteria.</p>
                    <p className="text-sm text-gray-400">
                        Try clearing a filter, adjusting your keyword search, or expanding the GPS radius.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {listings.map((listing) => {
                        const isOwner = user?._id === listing.donorId?._id;

                        return (
                            <div
                                key={listing._id}
                                onClick={() => router.push(`/listings/${listing._id}`)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        router.push(`/listings/${listing._id}`);
                                    }
                                }}
                                className="group flex flex-col bg-white rounded-3xl shadow-md border border-gray-100 overflow-hidden hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 cursor-pointer"
                            >
                                <div className="block h-48 bg-gray-100 relative overflow-hidden">
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent z-10 pointer-events-none"></div>
                                    {listing.imageUrls && listing.imageUrls.length > 0 ? (
                                        <img
                                            src={listing.imageUrls[0]}
                                            alt={listing.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-6xl bg-emerald-50/50 group-hover:scale-110 transition-transform duration-500">
                                            🍲
                                        </div>
                                    )}
                                    <span className="absolute top-4 left-4 z-20 bg-white/95 text-gray-800 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase">
                                        {(listing.category || 'OTHER').replace('_', ' ')}
                                    </span>
                                    <span
                                        className={`absolute top-4 right-4 z-20 text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wide ${
                                            listing.status === 'AVAILABLE'
                                                ? 'bg-emerald-600 text-white'
                                                : listing.status === 'RESERVED'
                                                ? 'bg-amber-100 text-amber-800'
                                                : listing.status === 'PICKED_UP'
                                                ? 'bg-blue-100 text-blue-800'
                                                : 'bg-gray-200 text-gray-700'
                                        }`}
                                    >
                                        {listing.status === 'PICKED_UP' ? 'PICKED UP' : listing.status}
                                    </span>
                                </div>

                                <div className="p-6 flex-grow flex flex-col">
                                    <h2 className="text-xl font-bold text-gray-900 group-hover:text-emerald-600 transition line-clamp-1 mb-1.5">
                                        {listing.title}
                                    </h2>

                                    {listing.dietaryTags && listing.dietaryTags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mb-2.5">
                                            {listing.dietaryTags.slice(0, 3).map((tag) => (
                                                <span
                                                    key={tag}
                                                    className="text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-100"
                                                >
                                                    {tag.replace('_', ' ')}
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">{listing.description}</p>

                                    <div className="space-y-2 mb-6 text-sm text-gray-500">
                                        <div className="flex items-center gap-2">
                                            <span className="w-5 h-5 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center text-xs">
                                                📦
                                            </span>
                                            <span className="font-medium text-gray-700">{listing.quantity}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="w-5 h-5 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-xs">
                                                ⏳
                                            </span>
                                            <span>Exp: {new Date(listing.expiryDate).toLocaleDateString()}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="w-5 h-5 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs">
                                                👤
                                            </span>
                                            <span className="truncate">
                                                {listing.donorId?.organizationName || listing.donorId?.name}{' '}
                                                {listing.donorId?.isVerified ? '✓ ' : ''}
                                                {typeof listing.donorId?.avgRating === 'number' && listing.donorId.avgRating > 0
                                                    ? `★ ${listing.donorId.avgRating.toFixed(1)}`
                                                    : ''}
                                            </span>
                                        </div>
                                    </div>

                                    <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="mt-auto pt-3 border-t border-gray-100 flex items-center gap-3"
                                    >
                                        <Link
                                            href={`/listings/${listing._id}`}
                                            className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-semibold text-xs transition text-center"
                                        >
                                            Details
                                        </Link>

                                        {isOwner ? (
                                            <button
                                                disabled
                                                className="flex-1 bg-gray-100 text-gray-400 py-2.5 rounded-xl font-bold shadow-none cursor-not-allowed border border-gray-200 text-xs"
                                            >
                                                Your Donation
                                            </button>
                                        ) : listing.status !== 'AVAILABLE' ? (
                                            <button
                                                disabled
                                                className="flex-1 bg-gray-100 text-gray-400 py-2.5 rounded-xl font-bold shadow-none cursor-not-allowed text-xs"
                                            >
                                                {listing.status}
                                            </button>
                                        ) : (
                                            <button
                                                onClick={() => handleRequest(listing._id)}
                                                disabled={requestingId === listing._id}
                                                className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-bold shadow-md hover:bg-emerald-700 disabled:opacity-60 hover:shadow-lg transition-all active:scale-95 text-xs"
                                            >
                                                {requestingId === listing._id ? 'Sending...' : 'Request Food'}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
