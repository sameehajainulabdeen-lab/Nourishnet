'use client';

import { useEffect, useState, use } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ImageUploader from '@/components/ImageUploader';
import { toast } from 'react-toastify';

const CATEGORIES = [
    { value: 'BAKERY', label: '🥖 Bakery & Bread' },
    { value: 'PRODUCE', label: '🥬 Fresh Produce & Fruit' },
    { value: 'COOKED_MEALS', label: '🍛 Cooked Meals' },
    { value: 'DAIRY', label: '🧀 Dairy & Chilled' },
    { value: 'PACKAGED', label: '📦 Packaged & Dry Goods' },
    { value: 'BEVERAGES', label: '🧃 Beverages' },
    { value: 'OTHER', label: '🍽️ Other Food Items' },
];

const DIETARY_OPTIONS = [
    { value: 'VEGETARIAN', label: 'Vegetarian' },
    { value: 'VEGAN', label: 'Vegan' },
    { value: 'HALAL', label: 'Halal' },
    { value: 'GLUTEN_FREE', label: 'Gluten Free' },
    { value: 'DAIRY_FREE', label: 'Dairy Free' },
    { value: 'NUT_FREE', label: 'Nut Free' },
];

export default function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const router = useRouter();
    const { user, token, isAuthenticated, isHydrated } = useSelector((state: RootState) => state.auth);

    const [formData, setFormData] = useState({
        title: '',
        description: '',
        category: 'OTHER',
        quantity: '',
        estimatedWeightKg: '',
        pickupWindow: '',
        expiryDate: '',
    });
    const [dietaryTags, setDietaryTags] = useState<string[]>([]);
    const [aiSafetyNotes, setAiSafetyNotes] = useState('');
    const [imageUrls, setImageUrls] = useState<string[]>([]);
    const [coordinates, setCoordinates] = useState<[number, number]>([0, 0]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [analyzingAI, setAnalyzingAI] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isHydrated) return;
        if (!isAuthenticated) {
            router.push('/login');
            return;
        }
        fetchListing();
    }, [id, isHydrated, isAuthenticated]);

    const fetchListing = async () => {
        try {
            setLoading(true);
            const res = await axios.get(`/api/listings/${id}`);
            const data = res.data;

            if (user && data.donorId?._id !== user._id) {
                setError('You are not authorized to edit this listing.');
                return;
            }

            setFormData({
                title: data.title || '',
                description: data.description || '',
                category: data.category || 'OTHER',
                quantity: data.quantity || '',
                estimatedWeightKg: data.estimatedWeightKg?.toString() || '',
                pickupWindow: data.pickupWindow || '',
                expiryDate: data.expiryDate ? new Date(data.expiryDate).toISOString().split('T')[0] : '',
            });

            if (Array.isArray(data.dietaryTags)) setDietaryTags(data.dietaryTags);
            if (data.aiSafetyNotes) setAiSafetyNotes(data.aiSafetyNotes);
            if (data.imageUrls) setImageUrls(data.imageUrls);
            if (data.pickupLocation?.coordinates) setCoordinates(data.pickupLocation.coordinates);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to fetch listing');
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const toggleDietaryTag = (tag: string) => {
        setDietaryTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
        );
    };

    const handleAIAnalyze = async () => {
        if (!formData.title.trim()) {
            toast.warning('Enter a food title first.');
            return;
        }
        setAnalyzingAI(true);
        try {
            const res = await axios.post(
                '/api/ai/analyze-listing',
                {
                    title: formData.title,
                    description: formData.description,
                    quantity: formData.quantity,
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const ai = res.data;
            setFormData((prev) => ({
                ...prev,
                category: ai.category || prev.category,
                estimatedWeightKg: ai.estimatedWeightKg?.toString() || prev.estimatedWeightKg,
                description: ai.polishedDescription || prev.description,
            }));
            if (Array.isArray(ai.dietaryTags)) setDietaryTags(ai.dietaryTags);
            setAiSafetyNotes(ai.safetyGuidance || '');
            toast.success('AI insights updated!');
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'AI analysis failed');
        } finally {
            setAnalyzingAI(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            await axios.put(
                `/api/listings/${id}`,
                {
                    ...formData,
                    estimatedWeightKg: formData.estimatedWeightKg ? parseFloat(formData.estimatedWeightKg) : undefined,
                    dietaryTags,
                    aiSafetyNotes,
                    imageUrls,
                    pickupLocation: { type: 'Point', coordinates },
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            toast.success('Listing successfully updated!');
            router.push(`/listings/${id}`);
        } catch (err: any) {
            const msg = err.response?.data?.error || 'Failed to update listing';
            setError(msg);
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    if (loading || !isHydrated) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-emerald-600"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="max-w-xl mx-auto py-16 px-4 text-center">
                <div className="bg-red-50 text-red-700 p-6 rounded-2xl border border-red-200 mb-6">
                    <p className="font-bold">{error}</p>
                </div>
                <Link href={`/listings/${id}`} className="text-emerald-600 font-semibold hover:underline">
                    &larr; Back to Listing
                </Link>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto py-8 px-4">
            <div className="mb-6">
                <Link href={`/listings/${id}`} className="text-sm font-semibold text-emerald-600 hover:text-emerald-700">
                    &larr; Cancel and Return to Listing
                </Link>
            </div>

            <div className="bg-white p-8 md:p-10 rounded-3xl shadow-xl border border-gray-100">
                <div className="border-b border-gray-100 pb-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-extrabold text-gray-900">Edit Food Listing</h1>
                        <p className="text-gray-500 mt-1 text-sm">Update the details of your available donation.</p>
                    </div>
                    <button
                        type="button"
                        onClick={handleAIAnalyze}
                        disabled={analyzingAI}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
                    >
                        {analyzingAI ? 'Analyzing...' : '✨ Refresh with AI'}
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Title</label>
                        <input
                            name="title"
                            value={formData.title}
                            onChange={handleChange}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-gray-800"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Category</label>
                            <select
                                name="category"
                                value={formData.category}
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-gray-800 bg-white"
                            >
                                {CATEGORIES.map((cat) => (
                                    <option key={cat.value} value={cat.value}>
                                        {cat.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Pickup Window</label>
                            <input
                                name="pickupWindow"
                                value={formData.pickupWindow}
                                onChange={handleChange}
                                placeholder="e.g., 3:00 PM - 7:00 PM"
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-gray-800"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Dietary Tags</label>
                        <div className="flex flex-wrap gap-2">
                            {DIETARY_OPTIONS.map((opt) => {
                                const active = dietaryTags.includes(opt.value);
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => toggleDietaryTag(opt.value)}
                                        className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                                            active
                                                ? 'bg-emerald-600 text-white border-emerald-600'
                                                : 'bg-gray-50 text-gray-600 border-gray-200'
                                        }`}
                                    >
                                        {active ? '✓ ' : ''}
                                        {opt.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
                        <textarea
                            rows={4}
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-gray-800"
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Quantity</label>
                            <input
                                name="quantity"
                                value={formData.quantity}
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-gray-800"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Est. Weight (kg)</label>
                            <input
                                type="number"
                                step="0.1"
                                name="estimatedWeightKg"
                                value={formData.estimatedWeightKg}
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-gray-800"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-1">Expiry Date</label>
                            <input
                                type="date"
                                name="expiryDate"
                                value={formData.expiryDate}
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-gray-800"
                                required
                            />
                        </div>
                    </div>

                    <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                        <label className="block text-xs font-bold text-gray-700 mb-2">GPS Coordinates (Longitude, Latitude)</label>
                        <div className="grid grid-cols-2 gap-3">
                            <input
                                type="number"
                                step="0.000001"
                                value={coordinates[0]}
                                onChange={(e) => setCoordinates([parseFloat(e.target.value) || 0, coordinates[1]])}
                                placeholder="Longitude"
                                className="px-3 py-2 bg-white rounded-lg border border-gray-200 text-sm"
                            />
                            <input
                                type="number"
                                step="0.000001"
                                value={coordinates[1]}
                                onChange={(e) => setCoordinates([coordinates[0], parseFloat(e.target.value) || 0])}
                                placeholder="Latitude"
                                className="px-3 py-2 bg-white rounded-lg border border-gray-200 text-sm"
                            />
                        </div>
                    </div>

                    <div className="pt-2">
                        <ImageUploader token={token} imageUrls={imageUrls} onChange={setImageUrls} maxImages={3} />
                    </div>

                    <div className="pt-4 flex gap-4">
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white py-3.5 rounded-xl font-bold text-base shadow-lg shadow-emerald-200 transition"
                        >
                            {saving ? 'Saving Changes...' : 'Save Changes'}
                        </button>
                        <Link
                            href={`/listings/${id}`}
                            className="px-6 py-3.5 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-xl font-semibold text-base transition text-center"
                        >
                            Cancel
                        </Link>
                    </div>
                </form>
            </div>
        </div>
    );
}
