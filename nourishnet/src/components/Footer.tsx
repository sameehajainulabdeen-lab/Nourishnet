'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Footer() {
    const pathname = usePathname();
    // Hide outer footer on /messages & /admin/login so chat fits strictly in 100dvh with inner scroll only
    if (pathname === '/messages' || pathname.startsWith('/admin')) {
        return null;
    }

    return (
        <footer className="border-t border-gray-200/80 bg-white/80 backdrop-blur mt-12">
            <div className="container mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500">
                <div className="flex items-center gap-2 text-center sm:text-left">
                    <span className="w-6 h-6 rounded-md bg-emerald-600 text-white font-bold flex items-center justify-center text-xs flex-shrink-0">
                        N
                    </span>
                    <span className="font-bold text-gray-800">NourishNet</span>
                    <span>• Real-Time Food Rescue &amp; Zero-Waste Network</span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5 font-medium">
                    <Link href="/listings" className="hover:text-emerald-600 transition">
                        Find Food
                    </Link>
                    <Link href="/listings/create" className="hover:text-emerald-600 transition">
                        Donate Surplus
                    </Link>
                    <Link href="/requests/incoming" className="hover:text-emerald-600 transition">
                        Incoming Requests
                    </Link>
                    <Link href="/dashboard" className="hover:text-emerald-600 transition">
                        Dashboard
                    </Link>
                    <Link href="/messages" className="hover:text-emerald-600 transition">
                        Messages
                    </Link>
                    <Link href="/contact" className="hover:text-emerald-600 transition">
                        Contact Support
                    </Link>
                </div>
            </div>
        </footer>
    );
}
