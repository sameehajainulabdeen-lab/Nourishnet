'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useSocket } from '@/components/SocketProvider';

interface TicketItem {
    _id: string;
    name: string;
    email: string;
    category: string;
    priority: string;
    subject: string;
    message: string;
    status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
    adminResponse?: string;
    createdAt: string;
    updatedAt: string;
}

const CATEGORIES = [
    { value: 'GENERAL', label: '💬 General Inquiry' },
    { value: 'FOOD_SAFETY', label: '⚠️ Urgent Food Safety Concern' },
    { value: 'PARTNER_VERIFICATION', label: '🛡️ NGO / Business Verification' },
    { value: 'TECHNICAL_BUG', label: '🛠️ Technical Support / Issue' },
    { value: 'FEEDBACK', label: '🌟 Community Feedback' },
];

export default function ContactSupportPage() {
    const { user, token, isAuthenticated } = useSelector((state: RootState) => state.auth);
    const { socket } = useSocket();

    const [formData, setFormData] = useState({
        name: '',
        email: '',
        category: 'GENERAL',
        priority: 'MEDIUM',
        subject: '',
        message: '',
    });
    const [submitting, setSubmitting] = useState(false);
    const [submittedSuccess, setSubmittedSuccess] = useState(false);

    const [myTickets, setMyTickets] = useState<TicketItem[]>([]);
    const [loadingTickets, setLoadingTickets] = useState(false);

    // Pre-fill user details when logged in
    useEffect(() => {
        if (user) {
            setFormData((prev) => ({
                ...prev,
                name: prev.name || user.name || '',
                email: prev.email || user.email || '',
            }));
        }
    }, [user]);

    const fetchMyTickets = useCallback(async () => {
        if (!token) return;
        try {
            setLoadingTickets(true);
            const res = await axios.get('/api/support', {
                headers: { Authorization: `Bearer ${token}` },
            });
            setMyTickets(Array.isArray(res.data) ? res.data : []);
        } catch {
            // Non-critical
        } finally {
            setLoadingTickets(false);
        }
    }, [token]);

    useEffect(() => {
        if (isAuthenticated && token) {
            fetchMyTickets();
        }
    }, [isAuthenticated, token, fetchMyTickets]);

    useEffect(() => {
        if (!socket) return;
        const onSupportUpdated = () => {
            fetchMyTickets();
        };
        socket.on('support:updated', onSupportUpdated);
        return () => {
            socket.off('support:updated', onSupportUpdated);
        };
    }, [socket, fetchMyTickets]);

    const handleQuickTopic = (category: string, subject: string, priority = 'MEDIUM') => {
        setFormData((prev) => ({
            ...prev,
            category,
            priority,
            subject,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setSubmittedSuccess(false);

        try {
            await axios.post('/api/support', formData, {
                headers: token ? { Authorization: `Bearer ${token}` } : undefined,
            });
            toast.success('Support message received! Our team has been notified in real time.');
            setSubmittedSuccess(true);
            setFormData((prev) => ({
                ...prev,
                subject: '',
                message: '',
            }));
            if (token) {
                fetchMyTickets();
            }
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to submit support message');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="max-w-6xl mx-auto py-8 px-4">
            {/* Hero Header */}
            <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-slate-900 text-white rounded-3xl p-8 mb-8 shadow-xl">
                <span className="inline-block bg-white/15 text-emerald-100 text-xs font-bold px-3 py-1 rounded-full mb-3">
                    🛟 24/7 Community Helpdesk
                </span>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                    Support &amp; Contact Us
                </h1>
                <p className="text-emerald-100/90 text-sm mt-2 max-w-2xl">
                    Need help coordinating a surplus pickup, verifying an NGO/Business license, reporting a food safety concern, or sharing product feedback? Send our team a message below.
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Support Form */}
                <div className="lg:col-span-2 bg-white rounded-3xl shadow-md border border-gray-100 p-8">
                    <h2 className="text-xl font-bold text-gray-900 mb-2">Send a Support Message</h2>
                    <p className="text-xs text-gray-500 mb-5">
                        Available for both guest visitors and registered members. Admins receive instant live alerts.
                    </p>

                    {/* Quick Topic Chips */}
                    <div className="flex flex-wrap gap-2 mb-6">
                        <button
                            type="button"
                            onClick={() =>
                                handleQuickTopic('PARTNER_VERIFICATION', 'Request NGO / Business Partner Verification', 'MEDIUM')
                            }
                            className="text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-full border border-emerald-200 transition"
                        >
                            🛡️ NGO Verification
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                handleQuickTopic('FOOD_SAFETY', 'Urgent Food Safety or Pickup Issue', 'HIGH')
                            }
                            className="text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 px-3 py-1.5 rounded-full border border-amber-200 transition"
                        >
                            ⚠️ Food Safety Report
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                handleQuickTopic('TECHNICAL_BUG', 'Help with Map, Notifications, or Chat', 'MEDIUM')
                            }
                            className="text-xs font-semibold bg-blue-50 hover:bg-blue-100 text-blue-800 px-3 py-1.5 rounded-full border border-blue-200 transition"
                        >
                            🛠️ Technical Support
                        </button>
                    </div>

                    {submittedSuccess && (
                        <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
                            <p className="font-bold">✓ Thank you for reaching out!</p>
                            <p className="text-xs mt-0.5">
                                Your support ticket has been saved and dispatched to NourishNet administrators.
                                {isAuthenticated
                                    ? ' Track live replies right below!'
                                    : ' We will follow up via your email address.'}
                            </p>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                    Your Name
                                </label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g., Sameeha"
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                    Email Address
                                </label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    placeholder="you@example.com"
                                    required
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                    Support Category
                                </label>
                                <select
                                    value={formData.category}
                                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm bg-white"
                                >
                                    {CATEGORIES.map((c) => (
                                        <option key={c.value} value={c.value}>
                                            {c.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                    Priority Level
                                </label>
                                <select
                                    value={formData.priority}
                                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm bg-white"
                                >
                                    <option value="LOW">Low — General Question</option>
                                    <option value="MEDIUM">Medium — Standard Support</option>
                                    <option value="HIGH">High — Urgent Food Pickup / Safety</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                Subject
                            </label>
                            <input
                                type="text"
                                value={formData.subject}
                                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                                placeholder="Brief summary of how we can help"
                                required
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                Message Details
                            </label>
                            <textarea
                                rows={5}
                                value={formData.message}
                                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                placeholder="Provide details, listing ID, or partner organization information..."
                                required
                                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-400 text-white font-bold py-3.5 rounded-2xl text-sm shadow-lg shadow-emerald-200 transition"
                        >
                            {submitting ? 'Submitting Ticket...' : 'Submit Support Request'}
                        </button>
                    </form>
                </div>

                {/* Right Column: Contact Details & Food Safety Guidance */}
                <div className="space-y-6">
                    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-6 space-y-4">
                        <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                            <span>📞</span> Direct Community Desk
                        </h3>
                        <div className="text-xs text-gray-600 space-y-3">
                            <div>
                                <p className="font-bold text-gray-800">Support Email</p>
                                <a href="mailto:sameehajainulabdeen@gmail.com" className="text-emerald-700 hover:underline font-medium">
                                    sameehajainulabdeen@gmail.com
                                </a>
                            </div>
                            <div>
                                <p className="font-bold text-gray-800">NGO Verification Desk</p>
                                <p>Mon – Sat, 9:00 AM – 8:00 PM IST</p>
                            </div>
                            <div>
                                <p className="font-bold text-gray-800">Community Operations Hub</p>
                                <p>Besant Nagar &amp; Adyar, Chennai, India</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 space-y-2">
                        <h3 className="font-bold text-emerald-900 text-sm flex items-center gap-1.5">
                            <span>🛡️</span> Food Safety Standards
                        </h3>
                        <p className="text-xs text-emerald-800 leading-relaxed">
                            Donors must share only unspoiled, hygienically stored food within safe consumption hours. Use our urgent ticket priority if any donated food appears compromised.
                        </p>
                    </div>
                </div>
            </div>

            {/* Live Ticket Tracker for Logged-in Users */}
            {isAuthenticated && (
                <div className="mt-10 bg-white rounded-3xl shadow-sm border border-gray-100 p-8">
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">🎫 My Support Tickets</h2>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Live status &amp; administrator responses for your submitted requests.
                            </p>
                        </div>
                        <button
                            onClick={fetchMyTickets}
                            className="text-xs font-bold text-emerald-600 hover:underline"
                        >
                            🔄 Refresh
                        </button>
                    </div>

                    {loadingTickets ? (
                        <div className="py-8 text-center">
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-emerald-600 mx-auto"></div>
                        </div>
                    ) : myTickets.length === 0 ? (
                        <div className="text-center py-8 bg-gray-50 rounded-2xl border border-dashed border-gray-200 text-xs text-gray-500">
                            No support tickets submitted yet.
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {myTickets.map((t) => (
                                <div key={t._id} className="p-5 rounded-2xl border border-gray-100 bg-gray-50/70">
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-bold text-sm text-gray-900">{t.subject}</h3>
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gray-200 text-gray-700">
                                                {t.category.replace('_', ' ')}
                                            </span>
                                        </div>
                                        <span
                                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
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
                                    <p className="text-xs text-gray-600 mb-2">{t.message}</p>
                                    {t.adminResponse && (
                                        <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900">
                                            <p className="font-bold mb-0.5">🛡️ Support Team Reply:</p>
                                            <p>{t.adminResponse}</p>
                                        </div>
                                    )}
                                    <p className="text-[10px] text-gray-400 mt-2 text-right">
                                        Submitted {new Date(t.createdAt).toLocaleString()}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
