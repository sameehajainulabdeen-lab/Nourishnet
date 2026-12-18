'use client';

import Link from 'next/link';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/redux/store';
import { logout } from '@/redux/features/authSlice';
import { useRouter, usePathname } from 'next/navigation';
import { useState } from 'react';
import NotificationDropdown from '@/components/NotificationDropdown';

export default function Navbar() {
    const { isAuthenticated, user, token } = useSelector((state: RootState) => state.auth);
    const dispatch = useDispatch();
    const router = useRouter();
    const pathname = usePathname();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const isAdminRoute = pathname.startsWith('/admin');
    const isAdminSession = isAuthenticated && user?.role === 'ADMIN';
    const useAdminNavbar = isAdminRoute || isAdminSession;

    const handleLogout = () => {
        dispatch(logout());
        setIsMobileMenuOpen(false);
        router.push(useAdminNavbar ? '/admin/login' : '/login');
    };

    const navLinkClass = (path: string) =>
        `font-medium text-sm transition-colors ${
            pathname === path || pathname.startsWith(`${path}/`)
                ? 'text-emerald-600 font-bold'
                : 'text-gray-600 hover:text-emerald-600'
        }`;

    // Dedicated Admin Console Navbar (Visually distinct dark operations chrome)
    if (useAdminNavbar) {
        return (
            <nav className="sticky top-0 z-50 bg-slate-950/95 backdrop-blur-md text-white border-b border-slate-800 shadow-lg">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center h-16">
                        <Link href={isAdminSession ? '/admin' : '/admin/login'} className="flex items-center gap-2.5">
                            <div className="w-8 h-8 bg-gradient-to-tr from-purple-600 to-emerald-500 rounded-lg flex items-center justify-center text-white font-bold text-base shadow">
                                🛡️
                            </div>
                            <div className="leading-tight">
                                <span className="text-base sm:text-lg font-extrabold tracking-tight block">
                                    NourishNet <span className="text-purple-400">Admin</span>
                                </span>
                                <span className="text-[10px] text-slate-400 uppercase tracking-widest hidden sm:block">
                                    Governance Console
                                </span>
                            </div>
                        </Link>

                        {/* Admin Desktop Links */}
                        <div className="hidden md:flex items-center space-x-5">
                            {isAdminSession ? (
                                <>
                                    <Link href="/admin?tab=metrics" className="text-xs font-semibold text-slate-300 hover:text-white transition">
                                        📊 Metrics &amp; AI
                                    </Link>
                                    <Link href="/admin?tab=users" className="text-xs font-semibold text-slate-300 hover:text-white transition">
                                        👥 Partner Governance
                                    </Link>
                                    <Link href="/admin?tab=listings" className="text-xs font-semibold text-slate-300 hover:text-white transition">
                                        🍲 Listing Moderation
                                    </Link>
                                    <Link href="/admin?tab=support" className="text-xs font-semibold text-slate-300 hover:text-white transition">
                                        🎫 Support Queue
                                    </Link>

                                    <div className="flex items-center gap-3 pl-4 border-l border-slate-800">
                                        <NotificationDropdown token={token} />
                                        <span className="text-xs font-bold bg-purple-950 text-purple-200 border border-purple-700/50 px-3 py-1 rounded-full">
                                            {user?.name}
                                        </span>
                                        <button
                                            onClick={handleLogout}
                                            className="text-xs font-bold text-white bg-red-600 hover:bg-red-700 px-3.5 py-1.5 rounded-full transition"
                                        >
                                            Sign Out
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="flex items-center gap-4 text-xs font-semibold">
                                    <Link href="/" className="text-slate-300 hover:text-white transition">
                                        Public Site
                                    </Link>
                                    <Link
                                        href="/login"
                                        className="px-4 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition"
                                    >
                                        Member Login
                                    </Link>
                                </div>
                            )}
                        </div>

                        {/* Mobile Controls */}
                        <div className="md:hidden flex items-center gap-2">
                            {isAdminSession && <NotificationDropdown token={token} />}
                            <button
                                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                                aria-label="Toggle admin menu"
                                className="text-slate-300 hover:text-white focus:outline-none p-2"
                            >
                                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    {isMobileMenuOpen ? (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    ) : (
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                    )}
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Admin Mobile Drawer */}
                {isMobileMenuOpen && (
                    <div className="md:hidden bg-slate-900 border-t border-slate-800">
                        <div className="px-4 pt-2 pb-5 space-y-1 text-sm">
                            {isAdminSession ? (
                                <>
                                    <Link href="/admin?tab=metrics" onClick={() => setIsMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800">
                                        📊 Metrics &amp; AI
                                    </Link>
                                    <Link href="/admin?tab=users" onClick={() => setIsMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800">
                                        👥 Partner Governance
                                    </Link>
                                    <Link href="/admin?tab=listings" onClick={() => setIsMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800">
                                        🍲 Listing Moderation
                                    </Link>
                                    <Link href="/admin?tab=support" onClick={() => setIsMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800">
                                        🎫 Support Queue
                                    </Link>
                                    <Link href="/notifications" onClick={() => setIsMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800">
                                        🔔 Notifications
                                    </Link>
                                    <button
                                        onClick={handleLogout}
                                        className="w-full text-left px-3 py-2 rounded-lg font-bold text-red-400 hover:bg-red-950/50"
                                    >
                                        Sign Out
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Link href="/" onClick={() => setIsMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800">
                                        Public Home
                                    </Link>
                                    <Link href="/login" onClick={() => setIsMobileMenuOpen(false)} className="block px-3 py-2 rounded-lg text-slate-200 hover:bg-slate-800">
                                        Member Login
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </nav>
        );
    }

    // Standard Community Member / Guest Navbar
    return (
        <nav className="sticky top-0 z-50 backdrop-blur-md bg-white/85 border-b border-gray-100 shadow-sm">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    {/* Logo */}
                    <Link href="/" className="flex items-center gap-2 group">
                        <div className="w-8 h-8 bg-gradient-to-tr from-emerald-600 to-teal-500 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-emerald-200 shadow-lg group-hover:scale-105 transition-transform">
                            N
                        </div>
                        <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-emerald-600 to-teal-500">
                            NourishNet
                        </span>
                    </Link>

                    {/* Desktop Navigation */}
                    <div className="hidden md:flex items-center space-x-5">
                        <Link href="/listings" className={navLinkClass('/listings')}>
                            Find Food
                        </Link>
                        <Link href="/contact" className={navLinkClass('/contact')}>
                            Support
                        </Link>

                        {isAuthenticated ? (
                            <>
                                <Link href="/listings/create" className={navLinkClass('/listings/create')}>
                                    Donate
                                </Link>
                                <Link href="/requests/incoming" className={navLinkClass('/requests/incoming')}>
                                    Requests
                                </Link>
                                <Link href="/dashboard" className={navLinkClass('/dashboard')}>
                                    Dashboard
                                </Link>
                                <Link href="/messages" className={`${navLinkClass('/messages')} flex items-center gap-1`}>
                                    <span>💬</span> Chat
                                </Link>
                                <Link href="/profile" className={navLinkClass('/profile')}>
                                    Profile
                                </Link>
                                <div className="flex items-center gap-2.5 pl-4 border-l border-gray-200">
                                    <NotificationDropdown token={token} />
                                    <Link
                                        href="/profile"
                                        className="text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-full transition flex items-center gap-1.5"
                                    >
                                        <span>{user?.name}</span>
                                        {user?.isVerified && (
                                            <span className="text-emerald-600 font-bold" title="Verified Partner">
                                                ✓
                                            </span>
                                        )}
                                    </Link>
                                    <button
                                        onClick={handleLogout}
                                        className="text-xs font-bold text-white bg-red-500 hover:bg-red-600 px-4 py-2 rounded-full shadow-sm hover:shadow transition-all"
                                    >
                                        Logout
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div className="flex items-center gap-4">
                                <Link href="/login" className="text-gray-600 hover:text-emerald-600 font-medium text-sm transition-colors">
                                    Login
                                </Link>
                                <Link
                                    href="/register"
                                    className="px-5 py-2.5 rounded-full bg-emerald-600 text-white text-sm font-semibold shadow-lg shadow-emerald-200 hover:bg-emerald-700 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300"
                                >
                                    Get Started
                                </Link>
                            </div>
                        )}
                    </div>

                    {/* Mobile controls */}
                    <div className="md:hidden flex items-center gap-2">
                        {isAuthenticated && <NotificationDropdown token={token} />}
                        <button
                            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                            aria-label="Toggle navigation menu"
                            className="text-gray-600 hover:text-gray-900 focus:outline-none p-2"
                        >
                            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                {isMobileMenuOpen ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                )}
                            </svg>
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile Menu */}
            {isMobileMenuOpen && (
                <div className="md:hidden bg-white border-t border-gray-100 animate-fade-in-down">
                    <div className="px-4 pt-2 pb-6 space-y-1">
                        <Link
                            href="/listings"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                        >
                            Find Food
                        </Link>
                        {isAuthenticated ? (
                            <>
                                <Link
                                    href="/listings/create"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                                >
                                    🍲 Donate Surplus Food
                                </Link>
                                <Link
                                    href="/requests/incoming"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                                >
                                    📩 Incoming Requests
                                </Link>
                                <Link
                                    href="/dashboard"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                                >
                                    Dashboard
                                </Link>
                                <Link
                                    href="/messages"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                                >
                                    💬 In-App Messages
                                </Link>
                                <Link
                                    href="/notifications"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                                >
                                    🔔 Notifications
                                </Link>
                                <Link
                                    href="/contact"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                                >
                                    🛟 Contact &amp; Support
                                </Link>
                                <Link
                                    href="/profile"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                                >
                                    👤 My Profile &amp; Reviews
                                </Link>
                                <button
                                    onClick={handleLogout}
                                    className="w-full text-left block px-3 py-2 rounded-md text-base font-medium text-red-600 hover:bg-red-50"
                                >
                                    Logout
                                </button>
                            </>
                        ) : (
                            <>
                                <Link
                                    href="/contact"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                                >
                                    🛟 Support &amp; Contact
                                </Link>
                                <Link
                                    href="/login"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-gray-700 hover:bg-emerald-50 hover:text-emerald-600"
                                >
                                    Login
                                </Link>
                                <Link
                                    href="/register"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-base font-medium text-emerald-600 hover:bg-emerald-50"
                                >
                                    Register
                                </Link>
                                <Link
                                    href="/admin/login"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                    className="block px-3 py-2 rounded-md text-sm font-medium text-purple-700 hover:bg-purple-50"
                                >
                                    🛡️ Admin Login
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            )}
        </nav>
    );
}
