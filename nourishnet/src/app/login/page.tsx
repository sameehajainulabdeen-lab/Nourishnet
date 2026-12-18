'use client';

import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { setCredentials } from '@/redux/features/authSlice';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';
import { toast } from 'react-toastify';
import PasswordInput from '@/components/PasswordInput';

export default function LoginPage() {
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
            dispatch(setCredentials(res.data));
            toast.success(`Welcome back, ${res.data.user?.name || 'Partner'}!`);
            router.push(res.data.user?.role === 'ADMIN' ? '/admin' : '/dashboard');
        } catch (err: any) {
            const msg = err.response?.data?.error || 'Login failed';
            setError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="flex justify-center items-center min-h-[80vh]">
            <div className="w-full max-w-md bg-white p-8 rounded-3xl shadow-2xl border border-gray-100">
                <div className="text-center mb-8">
                    <h1 className="text-3xl font-extrabold text-gray-900">Welcome Back</h1>
                    <p className="text-gray-500 mt-2">Sign in to access live donations &amp; alerts.</p>
                </div>

                {error && (
                    <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6 rounded-r-md">
                        <p className="text-red-700 text-sm">{error}</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                        <input
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all text-gray-800 bg-gray-50 focus:bg-white"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                        <PasswordInput
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="current-password"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-emerald-600 text-white py-3.5 rounded-xl font-bold text-lg shadow-lg shadow-emerald-200 hover:bg-emerald-700 disabled:bg-emerald-400 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-200"
                    >
                        {submitting ? 'Signing In...' : 'Sign In'}
                    </button>
                </form>

                <div className="mt-8 text-center text-sm text-gray-600 space-y-2">
                    <p>
                        Don&apos;t have an account?{' '}
                        <Link href="/register" className="text-emerald-600 font-semibold hover:underline">
                            Register now
                        </Link>
                    </p>
                    <p className="text-xs text-gray-400 pt-2 border-t border-gray-100">
                        Platform Moderator?{' '}
                        <Link href="/admin/login" className="text-purple-700 font-semibold hover:underline">
                            Admin Operations Login &rarr;
                        </Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
