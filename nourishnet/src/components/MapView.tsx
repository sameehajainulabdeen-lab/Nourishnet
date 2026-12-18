'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { calculateHaversineKm } from '@/lib/ai';

interface FoodListing {
    _id: string;
    title: string;
    description: string;
    category?: string;
    quantity: string;
    expiryDate: string;
    status: string;
    imageUrls?: string[];
    pickupLocation?: {
        type: string;
        coordinates: [number, number]; // [lng, lat]
    };
    donorId: {
        _id: string;
        name: string;
        organizationName?: string;
        isVerified?: boolean;
        address?: { city?: string; state?: string };
    };
}

interface MapViewProps {
    listings: FoodListing[];
    userLocation?: [number, number] | null;
}

export default function MapView({ listings, userLocation }: MapViewProps) {
    const router = useRouter();
    const mappedListings = listings.filter(
        (l) =>
            l.pickupLocation?.coordinates &&
            (l.pickupLocation.coordinates[0] !== 0 || l.pickupLocation.coordinates[1] !== 0)
    );

    const [selectedListing, setSelectedListing] = useState<FoodListing | null>(
        mappedListings.length > 0 ? mappedListings[0] : listings[0] || null
    );

    const activeListing =
        selectedListing && listings.some((l) => l._id === selectedListing._id)
            ? selectedListing
            : mappedListings[0] || listings[0] || null;

    const activeCoords = activeListing?.pickupLocation?.coordinates;
    const activeHasCoords = Boolean(activeCoords && (activeCoords[0] !== 0 || activeCoords[1] !== 0));

    const lat = activeHasCoords ? activeCoords![1] : userLocation?.[1] ?? null;
    const lng = activeHasCoords ? activeCoords![0] : userLocation?.[0] ?? null;

    let osmUrl: string | null = null;
    let gmapsUrl: string | null = null;
    if (lat !== null && lng !== null) {
        const bboxDelta = 0.035;
        const bbox = `${lng - bboxDelta},${lat - bboxDelta},${lng + bboxDelta},${lat + bboxDelta}`;
        osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
        gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    }

    return (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xl overflow-hidden mb-10">
            <div className="p-6 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-emerald-50/50 to-teal-50/50">
                <div>
                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        <span>🗺️</span> Interactive Food Redistribution Map
                    </h2>
                    <p className="text-xs text-gray-500 mt-1">
                        Click any donation card on the left to inspect its live OpenStreetMap coordinates.
                    </p>
                </div>
                <div className="text-xs text-emerald-800 font-semibold bg-emerald-100/70 px-3 py-1.5 rounded-full">
                    {mappedListings.length} GPS-Pinned Listings
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 min-h-[460px]">
                {/* Left: Interactive Listing Selector */}
                <div className="p-4 border-r border-gray-100 max-h-[460px] overflow-y-auto space-y-3">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                        Select a Donation ({listings.length}):
                    </p>

                    {listings.length === 0 ? (
                        <p className="text-sm text-gray-400 italic">No listings available to display on map.</p>
                    ) : (
                        listings.map((item) => {
                            const isSelected = activeListing?._id === item._id;
                            const hasCoords = Boolean(
                                item.pickupLocation?.coordinates &&
                                    (item.pickupLocation.coordinates[0] !== 0 || item.pickupLocation.coordinates[1] !== 0)
                            );
                            const distKm =
                                userLocation && hasCoords
                                    ? calculateHaversineKm(userLocation, item.pickupLocation!.coordinates)
                                    : null;

                            return (
                                <div
                                    key={item._id}
                                    onClick={() => setSelectedListing(item)}
                                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                                        isSelected
                                            ? 'bg-emerald-50/80 border-emerald-300 shadow-sm'
                                            : 'bg-gray-50 hover:bg-gray-100 border-gray-100'
                                    }`}
                                >
                                    <div className="flex justify-between items-start gap-2 mb-1">
                                        <h3 className="text-sm font-bold text-gray-900 line-clamp-1">{item.title}</h3>
                                        <span
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                                item.status === 'AVAILABLE'
                                                    ? 'bg-green-100 text-green-700'
                                                    : 'bg-gray-200 text-gray-600'
                                            }`}
                                        >
                                            {item.status}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500 mb-2">
                                        👤 {item.donorId?.organizationName || item.donorId?.name}{' '}
                                        {item.donorId?.address?.city ? `(${item.donorId.address.city})` : ''}
                                    </p>
                                    <div className="flex items-center justify-between text-[11px] text-gray-600">
                                        <span>📦 {item.quantity}</span>
                                        <div className="flex items-center gap-2">
                                            {distKm !== null ? (
                                                <span className="text-emerald-700 font-bold">📍 {distKm} km</span>
                                            ) : hasCoords ? (
                                                <span className="text-emerald-700 font-medium">📍 GPS</span>
                                            ) : null}
                                            <Link
                                                href={`/listings/${item._id}`}
                                                onClick={(e) => e.stopPropagation()}
                                                className="text-emerald-700 font-bold hover:underline"
                                            >
                                                Details &rarr;
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Right: Embedded OpenStreetMap */}
                <div className="lg:col-span-2 relative h-[460px] bg-gray-100">
                    {osmUrl ? (
                        <iframe
                            title="NourishNet Live Food Map"
                            className="w-full h-full border-0"
                            src={osmUrl}
                            loading="lazy"
                        />
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-slate-50">
                            <span className="text-4xl mb-3">📍</span>
                            <h3 className="font-bold text-gray-800 text-base mb-1">
                                GPS Coordinates Not Provided for Selected Item
                            </h3>
                            <p className="text-xs text-gray-500 max-w-md">
                                Enable &ldquo;Search Near Me&rdquo; or select a GPS-pinned listing from the sidebar to visualize its live map marker.
                            </p>
                        </div>
                    )}

                    {/* Overlay popup */}
                    {activeListing && (
                        <div
                            onClick={() => router.push(`/listings/${activeListing._id}`)}
                            className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-md bg-white/95 backdrop-blur-md p-4 rounded-2xl shadow-xl border border-gray-200 animate-fade-in cursor-pointer hover:border-emerald-300 transition"
                        >
                            <div className="flex justify-between items-start gap-2 mb-1">
                                <h4 className="font-bold text-gray-900 text-sm line-clamp-1">{activeListing.title}</h4>
                                <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full">
                                    {(activeListing.category || 'FOOD').replace('_', ' ')}
                                </span>
                            </div>
                            <p className="text-xs text-gray-600 line-clamp-2 mb-3">{activeListing.description}</p>
                            <div
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100"
                            >
                                <span className="text-xs text-gray-500 font-medium truncate">
                                    👤 {activeListing.donorId?.organizationName || activeListing.donorId?.name}
                                </span>
                                <div className="flex items-center gap-2">
                                    {gmapsUrl && (
                                        <a
                                            href={gmapsUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-bold transition"
                                        >
                                            Directions ↗
                                        </a>
                                    )}
                                    <Link
                                        href={`/listings/${activeListing._id}`}
                                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm"
                                    >
                                        Details &rarr;
                                    </Link>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
