'use client';

import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSocket } from '@/components/SocketProvider';
import { getNotificationIcon } from '@/components/NotificationDropdown';

export default function NotificationsPage() {
    const { isAuthenticated, isHydrated } = useSelector((state: RootState) => state.auth);
    const router = useRouter();
    const {
        connected,
        notifications,
        unreadCount,
        soundEnabled,
        browserAlertsEnabled,
        toggleSound,
        requestBrowserAlerts,
        playNotificationSound,
        refreshNotifications,
        markRead,
        markAllRead,
    } = useSocket();

    const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');

    useEffect(() => {
        if (isHydrated && !isAuthenticated) {
            router.push('/login');
        }
    }, [isHydrated, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            refreshNotifications();
        }
    }, [isAuthenticated, refreshNotifications]);

    if (!isHydrated) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-emerald-600"></div>
            </div>
        );
    }

    const filtered =
        filter === 'UNREAD' ? notifications.filter((n) => !n.isRead) : notifications;

    return (
        <div className="max-w-4xl mx-auto py-8 px-4">
            <div className="bg-white rounded-3xl border border-gray-100 shadow-lg p-6 sm:p-8 mb-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                                🔔 Notification Center
                            </h1>
                            <span
                                className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                                    connected
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : 'bg-amber-100 text-amber-700'
                                }`}
                            >
                                {connected ? '● Socket.IO Live' : 'Connecting...'}
                            </span>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">
                            Real-time activity alerts for donations, pickup requests, chats, handovers, reviews &amp; support.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={toggleSound}
                            className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                                soundEnabled
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-gray-100 text-gray-600 border-gray-200'
                            }`}
                        >
                            {soundEnabled ? '🔊 Sound On' : '🔇 Muted'}
                        </button>
                        <button
                            type="button"
                            onClick={playNotificationSound}
                            className="px-3 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
                        >
                            Test Alert Audio
                        </button>
                        {!browserAlertsEnabled && (
                            <button
                                type="button"
                                onClick={requestBrowserAlerts}
                                className="px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition"
                            >
                                Enable Desktop Popups
                            </button>
                        )}
                    </div>
                </div>

                {/* Filter Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 mt-6 pt-4 border-t border-gray-100">
                    <div className="flex gap-2">
                        <button
                            onClick={() => setFilter('ALL')}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                                filter === 'ALL'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            All ({notifications.length})
                        </button>
                        <button
                            onClick={() => setFilter('UNREAD')}
                            className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
                                filter === 'UNREAD'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            }`}
                        >
                            Unread ({unreadCount})
                        </button>
                    </div>

                    {unreadCount > 0 && (
                        <button
                            onClick={markAllRead}
                            className="text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:underline"
                        >
                            ✓ Mark All as Read
                        </button>
                    )}
                </div>
            </div>

            {filtered.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-14 text-center text-gray-400">
                    <span className="text-4xl block mb-2">📭</span>
                    <p className="font-bold text-gray-700 text-base">No notifications to display</p>
                    <p className="text-xs mt-1">
                        {filter === 'UNREAD'
                            ? 'You have read all your notifications!'
                            : 'Activity alerts will appear here automatically in real time.'}
                    </p>
                </div>
            ) : (
                <div className="space-y-3">
                    {filtered.map((item) => (
                        <div
                            key={item._id}
                            className={`p-5 rounded-2xl border transition flex items-start justify-between gap-4 ${
                                !item.isRead
                                    ? 'bg-emerald-50/50 border-emerald-200 shadow-sm'
                                    : 'bg-white border-gray-100'
                            }`}
                        >
                            <Link
                                href={item.link || '/dashboard'}
                                onClick={() => {
                                    if (!item.isRead) markRead(item._id);
                                }}
                                className="flex items-start gap-4 flex-1 min-w-0"
                            >
                                <span className="text-2xl mt-0.5 flex-shrink-0">
                                    {getNotificationIcon(item.type)}
                                </span>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap mb-1">
                                        <h3 className="font-bold text-sm text-gray-900">{item.title}</h3>
                                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                                            {item.type.replace(/_/g, ' ')}
                                        </span>
                                        {!item.isRead && (
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                                                NEW
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-sm text-gray-600 leading-relaxed">{item.message}</p>
                                    <p className="text-[11px] text-gray-400 mt-1.5">
                                        {new Date(item.createdAt).toLocaleString()}
                                    </p>
                                </div>
                            </Link>

                            {!item.isRead && (
                                <button
                                    type="button"
                                    onClick={() => markRead(item._id)}
                                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"
                                >
                                    Mark Read
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
