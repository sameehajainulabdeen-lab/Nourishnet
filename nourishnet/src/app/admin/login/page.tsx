'use client';

import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { setCredentials } from '@/redux/features/authSlice';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';
import { toast } from 'react-toastify';
import PasswordInput from '@/components/PasswordInput';

export default function AdminLoginPage() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const dispatch = useDispatch();
    const router = useRouter();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const res = await axios.post('/api/auth/login', { email, password });

            if (res.data.user?.role !== 'ADMIN') {
                const denied = 'Access denied: Standard member accounts cannot enter the Administrator Console.';
                setError(denied);
                toast.error(denied);
                setSubmitting(false);
                return;
            }

            dispatch(setCredentials(res.data));
            toast.success('Authenticated as NourishNet Administrator');
            router.push('/admin');
        } catch (err: any) {
            const msg = err.response?.data?.error || 'Authentication failed';
            setError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="flex justify-center items-center min-h-[78vh] px-4">
            <div className="w-full max-w-md bg-slate-900 text-white p-8 rounded-3xl shadow-2xl border border-slate-800">
                <div className="text-center mb-8">
                    <div className="w-14 h-14 bg-purple-600/20 border border-purple-500/40 rounded-2xl flex items-center justify-center text-2xl mx-auto mb-4">
                        🛡️
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-purple-300 bg-purple-950/80 px-3 py-1 rounded-full border border-purple-500/30">
                        Restricted Access
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-extrabold mt-3 tracking-tight">
                        Admin Operations Login
                    </h1>
                    <p className="text-slate-400 text-xs mt-1.5">
                        Platform governance, NGO verification, and support queue console.
                    </p>
                </div>

                {error && (
                    <div className="bg-red-950/70 border-l-4 border-red-500 p-3.5 mb-6 rounded-r-xl">
                        <p className="text-red-200 text-xs font-medium">{error}</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                            Administrator Email
                        </label>
                        <input
                            type="email"
                            placeholder="admin@nourishnet.org"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-slate-700 bg-slate-800 text-white placeholder-slate-400 focus:border-purple-400 focus:ring-2 focus:ring-purple-500/30 outline-none transition text-sm"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                            Security Password
                        </label>
                        <PasswordInput
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="current-password"
                            required
                            className="!bg-slate-800 !border-slate-700 !text-white placeholder-slate-400 focus:!border-purple-400"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-gradient-to-r from-purple-600 to-emerald-600 hover:from-purple-500 hover:to-emerald-500 text-white py-3.5 rounded-xl font-bold text-sm shadow-lg transition disabled:opacity-50"
                    >
                        {submitting ? 'Verifying Credentials...' : 'Enter Operations Console'}
                    </button>
                </form>

                <div className="mt-7 pt-5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                    <Link href="/login" className="hover:text-white transition">
                        &larr; Member Login
                    </Link>
                    <Link href="/" className="hover:text-white transition">
                        Public Home
                    </Link>
                </div>
            </div>
        </div>
    );
}
