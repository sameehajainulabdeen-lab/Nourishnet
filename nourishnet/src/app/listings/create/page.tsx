'use client';

import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useRouter } from 'next/navigation';
import axios from 'axios';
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

export default function CreateListingPage() {
    const { token, isAuthenticated, isHydrated } = useSelector((state: RootState) => state.auth);
    const router = useRouter();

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
    const [aiImpactPreview, setAiImpactPreview] = useState<{
        meals: number;
        co2Kg: number;
        engine: string;
    } | null>(null);
    const [analyzingAI, setAnalyzingAI] = useState(false);

    const [imageUrls, setImageUrls] = useState<string[]>([]);
    const [coordinates, setCoordinates] = useState<[number, number]>([0, 0]);
    const [locationStatus, setLocationStatus] = useState<string>('');
    const [detecting, setDetecting] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (isHydrated && !isAuthenticated) {
            router.push('/login');
        }
    }, [isHydrated, isAuthenticated, router]);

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
            toast.warning('Enter a food title first so the AI assistant can analyze it.');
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
                expiryDate: prev.expiryDate || ai.suggestedExpiryDate || '',
                description: ai.polishedDescription || prev.description,
            }));
            if (Array.isArray(ai.dietaryTags) && ai.dietaryTags.length > 0) {
                setDietaryTags(ai.dietaryTags);
            }
            setAiSafetyNotes(ai.safetyGuidance || '');
            setAiImpactPreview({
                meals: ai.estimatedMeals,
                co2Kg: ai.estimatedCo2Kg,
                engine: ai.engine,
            });
            toast.success('AI auto-classified category, dietary tags, weight & food safety notes!');
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'AI analysis failed');
        } finally {
            setAnalyzingAI(false);
        }
    };

    const handleDetectLocation = () => {
        if (!navigator.geolocation) {
            setLocationStatus('Geolocation is not supported by your browser.');
            return;
        }
        setDetecting(true);
        setLocationStatus('Requesting current GPS coordinates...');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lng = parseFloat(position.coords.longitude.toFixed(6));
                const lat = parseFloat(position.coords.latitude.toFixed(6));
                setCoordinates([lng, lat]);
                setLocationStatus(`Location locked: Latitude ${lat}, Longitude ${lng}`);
                setDetecting(false);
                toast.success('GPS coordinates captured!');
            },
            (error) => {
                setLocationStatus(`Geolocation notice: ${error.message}. Enter coordinates manually if needed.`);
                setDetecting(false);
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await axios.post(
                '/api/listings',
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
            toast.success('Food donation published live!');
            router.push('/listings');
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to create listing');
        } finally {
            setSubmitting(false);
        }
    };

    if (!isHydrated) {
        return (
            <div className="flex justify-center items-center min-h-[50vh]">
                <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-emerald-600"></div>
            </div>
        );
    }

    return (
        <div className="flex justify-center py-6 sm:py-8">
            <div className="w-full max-w-3xl bg-white p-5 sm:p-8 md:p-10 rounded-3xl shadow-xl border border-gray-100">
                <div className="border-b border-gray-100 pb-6 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-extrabold text-gray-900">Donate Surplus Food</h1>
                        <p className="text-gray-500 mt-1 text-sm">
                            Fill in details or use the AI Assistant for instant classification &amp; food safety guidance.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={handleAIAnalyze}
                        disabled={analyzingAI}
                        className="px-4 py-2.5 bg-gradient-to-r from-slate-900 to-emerald-800 hover:from-slate-800 hover:to-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                    >
                        <span>✨</span>
                        <span>{analyzingAI ? 'Analyzing Food...' : 'AI Auto-Fill & Safety Check'}</span>
                    </button>
                </div>

                {aiSafetyNotes && (
                    <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                                <span>✨</span> AI Food Safety &amp; Impact Assessment
                            </span>
                            {aiImpactPreview && (
                                <span className="text-[11px] font-bold bg-white px-2.5 py-0.5 rounded-full text-emerald-700 border border-emerald-200">
                                    ~{aiImpactPreview.meals} Meals • {aiImpactPreview.co2Kg} kg CO₂e Saved
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-emerald-800 leading-relaxed">{aiSafetyNotes}</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Food Title</label>
                            <input
                                name="title"
                                value={formData.title}
                                placeholder="e.g., 30 Fresh Sourdough Loaves & Pastries"
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all text-gray-800 bg-gray-50 focus:bg-white"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Category</label>
                            <select
                                name="category"
                                value={formData.category}
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all text-gray-800 bg-gray-50 focus:bg-white"
                            >
                                {CATEGORIES.map((cat) => (
                                    <option key={cat.value} value={cat.value}>
                                        {cat.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Quantity Label</label>
                            <input
                                name="quantity"
                                value={formData.quantity}
                                placeholder="e.g., 10 kg or 20 meal boxes"
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all text-gray-800 bg-gray-50 focus:bg-white"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Est. Weight (kg) <span className="text-xs font-normal text-gray-400">(auto-computed if blank)</span>
                            </label>
                            <input
                                type="number"
                                step="0.1"
                                min="0.1"
                                name="estimatedWeightKg"
                                value={formData.estimatedWeightKg}
                                placeholder="e.g., 10"
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all text-gray-800 bg-gray-50 focus:bg-white"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Expiry Date</label>
                            <input
                                type="date"
                                name="expiryDate"
                                value={formData.expiryDate}
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all text-gray-800 bg-gray-50 focus:bg-white"
                                required
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Preferred Pickup Window <span className="text-xs font-normal text-gray-400">(optional)</span>
                            </label>
                            <input
                                name="pickupWindow"
                                value={formData.pickupWindow}
                                placeholder="e.g., Today 4:00 PM - 7:30 PM at Rear Loading Bay"
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all text-gray-800 bg-gray-50 focus:bg-white"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Dietary &amp; Allergen Tags</label>
                            <div className="flex flex-wrap gap-2">
                                {DIETARY_OPTIONS.map((opt) => {
                                    const active = dietaryTags.includes(opt.value);
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => toggleDietaryTag(opt.value)}
                                            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                                                active
                                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                                            }`}
                                        >
                                            {active ? '✓ ' : ''}
                                            {opt.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">Description &amp; Notes</label>
                            <textarea
                                rows={4}
                                name="description"
                                value={formData.description}
                                placeholder="Describe ingredients, packaging, storage temperature, and pickup instructions..."
                                onChange={handleChange}
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all text-gray-800 bg-gray-50 focus:bg-white"
                            />
                        </div>

                        <div className="md:col-span-2 p-5 bg-emerald-50/60 rounded-2xl border border-emerald-100">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                                <div>
                                    <h3 className="font-bold text-gray-900 flex items-center gap-1.5 text-base">
                                        <span>📍</span> Pickup Geolocation (2dsphere Coordinates)
                                    </h3>
                                    <p className="text-xs text-gray-600 mt-0.5">
                                        Captures GPS coordinates for live map pins &amp; recipient radius matching.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleDetectLocation}
                                    disabled={detecting}
                                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center justify-center gap-1.5 whitespace-nowrap"
                                >
                                    {detecting ? 'Detecting...' : '📍 Detect My Location'}
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                    <label className="text-gray-500 block mb-1 font-medium">Longitude</label>
                                    <input
                                        type="number"
                                        step="0.000001"
                                        value={coordinates[0]}
                                        onChange={(e) => setCoordinates([parseFloat(e.target.value) || 0, coordinates[1]])}
                                        className="w-full px-3 py-2 bg-white rounded-lg border border-gray-200 text-gray-800"
                                    />
                                </div>
                                <div>
                                    <label className="text-gray-500 block mb-1 font-medium">Latitude</label>
                                    <input
                                        type="number"
                                        step="0.000001"
                                        value={coordinates[1]}
                                        onChange={(e) => setCoordinates([coordinates[0], parseFloat(e.target.value) || 0])}
                                        className="w-full px-3 py-2 bg-white rounded-lg border border-gray-200 text-gray-800"
                                    />
                                </div>
                            </div>
                            {locationStatus && (
                                <p className="text-xs text-emerald-800 mt-2 font-medium bg-white/70 py-1.5 px-3 rounded-lg border border-emerald-100">
                                    {locationStatus}
                                </p>
                            )}
                        </div>

                        <div className="md:col-span-2 pt-2">
                            <ImageUploader token={token} imageUrls={imageUrls} onChange={setImageUrls} maxImages={3} />
                        </div>
                    </div>

                    <div className="pt-4">
                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-emerald-200 hover:bg-emerald-700 disabled:bg-emerald-400 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
                        >
                            {submitting ? 'Publishing Donation...' : 'Publish Food Donation'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
