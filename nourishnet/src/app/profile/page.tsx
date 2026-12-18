'use client';

import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/redux/store';
import { updateUser } from '@/redux/features/authSlice';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';
import { toast } from 'react-toastify';

export default function ProfilePage() {
    const { token, isAuthenticated, isHydrated } = useSelector((state: RootState) => state.auth);
    const dispatch = useDispatch();
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [profile, setProfile] = useState<any>(null);
    const [stats, setStats] = useState<any>(null);
    const [reviews, setReviews] = useState<any[]>([]);

    const [formData, setFormData] = useState({
        name: '',
        phone: '',
        bio: '',
        organizationName: '',
        taxIdOrLicense: '',
        address: {
            line1: '',
            city: '',
            state: '',
            postalCode: '',
            country: '',
        },
    });

    useEffect(() => {
        if (!isHydrated) return;
        if (!isAuthenticated) {
            router.push('/login');
        } else if (token) {
            fetchProfileData();
        }
    }, [isHydrated, token, isAuthenticated, router]);

    const fetchProfileData = async () => {
        try {
            setLoading(true);
            const res = await axios.get('/api/users/profile', {
                headers: { Authorization: `Bearer ${token}` },
            });

            const u = res.data.user;
            setProfile(u);
            setStats(res.data.stats);
            setFormData({
                name: u.name || '',
                phone: u.phone || '',
                bio: u.bio || '',
                organizationName: u.organizationName || '',
                taxIdOrLicense: u.taxIdOrLicense || '',
                address: {
                    line1: u.address?.line1 || '',
                    city: u.address?.city || '',
                    state: u.address?.state || '',
                    postalCode: u.address?.postalCode || '',
                    country: u.address?.country || '',
                },
            });

            if (u._id) {
                try {
                    const revRes = await axios.get(`/api/reviews?userId=${u._id}`);
                    setReviews(revRes.data);
                } catch {
                    setReviews([]);
                }
            }
        } catch (err) {
            console.error('Failed to load profile', err);
            toast.error('Failed to load profile data.');
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        if (name.startsWith('address.')) {
            const key = name.split('.')[1];
            setFormData((prev) => ({
                ...prev,
                address: { ...prev.address, [key]: value },
            }));
        } else {
            setFormData((prev) => ({ ...prev, [name]: value }));
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const res = await axios.put('/api/users/profile', formData, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setProfile(res.data.user);
            dispatch(updateUser(res.data.user));
            toast.success('Profile changes saved!');
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to update profile.');
        } finally {
            setSaving(false);
        }
    };

    if (!isHydrated || loading) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-emerald-600"></div>
            </div>
        );
    }

    const avgRating = profile?.avgRating || 0;
    const reviewCount = profile?.reviewCount || 0;

    return (
        <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6">
            {/* Page Header */}
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 mb-8">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div className="flex items-center gap-5">
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-white text-3xl font-bold flex items-center justify-center shadow-lg shadow-emerald-500/20">
                            {profile?.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                            <div className="flex items-center gap-3">
                                <h1 className="text-2xl font-bold text-gray-900">{profile?.name}</h1>
                                {profile?.isVerified ? (
                                    <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-1 rounded-full font-bold flex items-center gap-1">
                                        ✓ Verified
                                    </span>
                                ) : (
                                    <span className="bg-gray-100 text-gray-600 text-xs px-2.5 py-1 rounded-full font-medium">
                                        Member
                                    </span>
                                )}
                            </div>
                            <p className="text-sm text-gray-500 mt-0.5">{profile?.email}</p>
                            <div className="flex items-center gap-2 mt-2">
                                <span className="text-xs px-2.5 py-1 rounded-lg font-bold bg-emerald-50 text-emerald-700 uppercase">
                                    {profile?.role}
                                </span>
                                {profile?.organizationName && (
                                    <span className="text-xs text-gray-600 font-medium">
                                        🏢 {profile?.organizationName}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Trust Rating Summary */}
                    <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4 sm:p-5 flex items-center gap-4">
                        <div className="text-center">
                            <span className="text-3xl font-extrabold text-emerald-800">
                                {avgRating > 0 ? avgRating.toFixed(1) : 'New'}
                            </span>
                            <div className="flex text-amber-400 text-sm mt-1 justify-center">
                                {[1, 2, 3, 4, 5].map((star) => (
                                    <span key={star}>{star <= Math.round(avgRating) ? '★' : '☆'}</span>
                                ))}
                            </div>
                            <span className="text-xs text-emerald-600 block mt-0.5 font-medium">
                                {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                            </span>
                        </div>
                        <div className="border-l border-emerald-200 pl-4 text-xs text-emerald-900 space-y-1">
                            <p className="font-semibold text-emerald-800">Community Trust Score</p>
                            <p>
                                Completed Donations: <span className="font-bold">{stats?.completedDonations || 0}</span>
                            </p>
                            <p>
                                Completed Pickups: <span className="font-bold">{stats?.completedRequests || 0}</span>
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Edit Profile Form */}
                <div className="lg:col-span-2 bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
                    <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2">
                        <span>✏️</span> Edit Profile Information
                    </h2>

                    <form onSubmit={handleSave} className="space-y-5">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    required
                                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                                    Email Address
                                </label>
                                <input
                                    type="email"
                                    value={profile?.email || ''}
                                    disabled
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-500 cursor-not-allowed"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                                    Phone Number
                                </label>
                                <input
                                    type="text"
                                    name="phone"
                                    value={formData.phone}
                                    onChange={handleChange}
                                    placeholder="+1 (555) 000-0000"
                                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                                    Organization Name (Optional)
                                </label>
                                <input
                                    type="text"
                                    name="organizationName"
                                    value={formData.organizationName}
                                    onChange={handleChange}
                                    placeholder="e.g. Sunrise Bakery / Hope Kitchen"
                                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                                />
                            </div>
                        </div>

                        <div className="space-y-3 pt-1">
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                                Pickup Address / Operating Location
                            </label>
                            <input
                                type="text"
                                name="address.line1"
                                value={formData.address.line1}
                                onChange={handleChange}
                                placeholder="Street Address"
                                className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                            />
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                <input
                                    type="text"
                                    name="address.city"
                                    value={formData.address.city}
                                    onChange={handleChange}
                                    placeholder="City"
                                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-800"
                                />
                                <input
                                    type="text"
                                    name="address.state"
                                    value={formData.address.state}
                                    onChange={handleChange}
                                    placeholder="State"
                                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-800"
                                />
                                <input
                                    type="text"
                                    name="address.postalCode"
                                    value={formData.address.postalCode}
                                    onChange={handleChange}
                                    placeholder="Postal Code"
                                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-800"
                                />
                                <input
                                    type="text"
                                    name="address.country"
                                    value={formData.address.country}
                                    onChange={handleChange}
                                    placeholder="Country"
                                    className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-800"
                                />
                            </div>
                        </div>

                        {(profile?.role === 'BUSINESS' || profile?.role === 'NGO') && (
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                                    Tax ID / NGO Registration / Food Handler License
                                </label>
                                <input
                                    type="text"
                                    name="taxIdOrLicense"
                                    value={formData.taxIdOrLicense}
                                    onChange={handleChange}
                                    placeholder="Registration license for Admin verification"
                                    className="w-full bg-white border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                                Bio / Mission Statement
                            </label>
                            <textarea
                                name="bio"
                                rows={3}
                                value={formData.bio}
                                onChange={handleChange}
                                placeholder="Tell fellow donors and recipients about your mission..."
                                className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 resize-none"
                            ></textarea>
                        </div>

                        <button
                            type="submit"
                            disabled={saving}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-6 rounded-xl text-sm transition shadow-md shadow-emerald-600/10 disabled:opacity-50"
                        >
                            {saving ? 'Saving Changes...' : 'Save Profile Changes'}
                        </button>
                    </form>
                </div>

                {/* Sidebar: Activity & Stats */}
                <div className="space-y-6">
                    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6">
                        <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <span>📊</span> Live Activity Summary
                        </h3>
                        <div className="space-y-3">
                            <div className="flex justify-between items-center py-2 border-b border-gray-50 text-sm">
                                <span className="text-gray-500">Listings Created</span>
                                <span className="font-bold text-gray-900">{stats?.totalListings || 0}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-gray-50 text-sm">
                                <span className="text-gray-500">Donations Completed</span>
                                <span className="font-bold text-emerald-600">{stats?.completedDonations || 0}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-gray-50 text-sm">
                                <span className="text-gray-500">Food Rescued</span>
                                <span className="font-bold text-emerald-700">{stats?.donatedKg || 0} kg</span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-gray-50 text-sm">
                                <span className="text-gray-500">Meals Enabled</span>
                                <span className="font-bold text-blue-600">{stats?.mealsProvided || 0} meals</span>
                            </div>
                            <div className="flex justify-between items-center py-2 text-sm">
                                <span className="text-gray-500">Requests Completed</span>
                                <span className="font-bold text-blue-600">{stats?.completedRequests || 0}</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-3xl p-6 shadow-md">
                        <h4 className="font-bold mb-2 flex items-center gap-2">
                            <span>🌱</span> Verified Giving
                        </h4>
                        <p className="text-xs text-emerald-100 leading-relaxed mb-4">
                            Keep your organization &amp; contact details accurate. Admins can verify Business &amp; NGO licenses directly from the Operations Console.
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Link
                                href="/dashboard"
                                className="inline-block bg-white text-emerald-800 text-xs font-bold px-4 py-2 rounded-xl hover:bg-emerald-50 transition"
                            >
                                Dashboard &rarr;
                            </Link>
                            {profile?._id && (
                                <Link
                                    href={`/profile/${profile._id}`}
                                    className="inline-block bg-white/15 text-white text-xs font-bold px-4 py-2 rounded-xl hover:bg-white/25 transition"
                                >
                                    Public Card &rarr;
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Reviews Section */}
            <div className="mt-10 bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <span>⭐</span> Community Reviews &amp; Trust Feedback
                        </h2>
                        <p className="text-xs text-gray-500 mt-1">
                            Verified ratings given after confirmed food handovers.
                        </p>
                    </div>
                    <span className="text-xs bg-gray-100 text-gray-600 font-bold px-3 py-1.5 rounded-full">
                        {reviews.length} {reviews.length === 1 ? 'Review' : 'Reviews'}
                    </span>
                </div>

                {reviews.length === 0 ? (
                    <div className="text-center py-10 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                        <span className="text-3xl block mb-2">🌟</span>
                        <p className="text-sm font-semibold text-gray-700">No reviews yet</p>
                        <p className="text-xs text-gray-400 mt-1 max-w-sm mx-auto">
                            Complete food handovers with community members to receive trust ratings!
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                                            <span key={star}>{star <= rev.rating ? '★' : '☆'}</span>
                                        ))}
                                    </div>
                                </div>
                                <p className="text-xs text-gray-600 italic bg-white p-3 rounded-xl border border-gray-100 mb-2">
                                    &ldquo;{rev.comment}&rdquo;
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
