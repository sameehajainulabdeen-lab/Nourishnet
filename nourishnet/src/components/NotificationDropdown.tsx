'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSocket } from '@/components/SocketProvider';

export function getNotificationIcon(type: string) {
    switch (type) {
        case 'NEW_LISTING': return '🍲';
        case 'LISTING_UPDATED': return '📝';
        case 'REQUEST_RECEIVED': return '📩';
        case 'REQUEST_ACCEPTED': return '✅';
        case 'REQUEST_REJECTED': return '❌';
        case 'PICKUP_CONFIRMED': return '🎉';
        case 'NEW_MESSAGE': return '💬';
        case 'NEW_REVIEW': return '⭐';
        case 'ACCOUNT_VERIFIED': return '🛡️';
        case 'SUPPORT_TICKET': return '🎫';
        case 'SUPPORT_REPLY': return '📨';
        default: return '🔔';
    }
}

export default function NotificationDropdown({ token }: { token: string | null }) {
    const {
        connected,
        notifications,
        unreadCount,
        soundEnabled,
        browserAlertsEnabled,
        toggleSound,
        requestBrowserAlerts,
        playNotificationSound,
        markRead,
        markAllRead,
    } = useSocket();

    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const formatTime = (dateStr: string) => {
        const diffMs = Date.now() - new Date(dateStr).getTime();
        const diffMins = Math.floor(diffMs / 60000);
        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        const diffHours = Math.floor(diffMins / 60);
        if (diffHours < 24) return `${diffHours}h ago`;
        return new Date(dateStr).toLocaleDateString();
    };

    if (!token) return null;

    return (
        <div className="relative flex items-center gap-1" ref={dropdownRef}>
            {/* Sound Enable / Mute Toggle */}
            <button
                type="button"
                onClick={toggleSound}
                title={
                    soundEnabled
                        ? 'Notification Sound Active (/notification.mp3.mpeg) - Click to Mute'
                        : 'Notification Sound Muted - Click to Unmute'
                }
                className={`p-2 rounded-full transition text-sm focus:outline-none ${
                    soundEnabled ? 'text-emerald-600 hover:bg-emerald-50' : 'text-gray-400 hover:bg-gray-100'
                }`}
            >
                {soundEnabled ? '🔊' : '🔇'}
            </button>

            {/* Bell Icon Trigger */}
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="relative p-2 text-gray-600 hover:text-emerald-600 rounded-full hover:bg-gray-100 transition focus:outline-none"
                title="Live Socket.IO Notifications"
            >
                <span className="text-xl">🔔</span>
                <span
                    className={`absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full border border-white ${
                        connected ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                    title={connected ? 'Real-Time Socket.IO Active' : 'Connecting...'}
                />
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-extrabold w-5 h-5 rounded-full flex items-center justify-center shadow-sm animate-pulse">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {/* Dropdown Menu */}
            {isOpen && (
                <div className="fixed sm:absolute right-2 sm:right-0 top-16 sm:top-12 w-[calc(100vw-1rem)] sm:w-96 bg-white rounded-3xl shadow-2xl border border-gray-100 z-50 overflow-hidden animate-fade-in-down">
                    <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-emerald-50/70 to-teal-50/70">
                        <div className="flex items-center gap-2">
                            <h3 className="font-bold text-gray-900 text-sm">Notifications</h3>
                            <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    connected ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                                }`}
                            >
                                {connected ? '● Live' : 'Reconnecting'}
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            {!browserAlertsEnabled && (
                                <button
                                    type="button"
                                    onClick={requestBrowserAlerts}
                                    className="text-[10px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded-lg border border-blue-200"
                                    title="Allow Desktop Notifications"
                                >
                                    Desktop
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={playNotificationSound}
                                className="text-[10px] font-semibold text-gray-600 hover:text-emerald-700 bg-white px-2 py-0.5 rounded-lg border border-gray-200"
                                title="Play /notification.mp3.mpeg"
                            >
                                🔊 Test
                            </button>
                            {unreadCount > 0 && (
                                <button
                                    type="button"
                                    onClick={markAllRead}
                                    className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 hover:underline ml-1"
                                >
                                    Mark all
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-gray-50">
                        {notifications.length === 0 ? (
                            <div className="py-10 text-center text-gray-400 text-xs">
                                <p className="text-2xl mb-1">📭</p>
                                <p>No notifications yet</p>
                            </div>
                        ) : (
                            notifications.slice(0, 12).map((item) => (
                                <Link
                                    key={item._id}
                                    href={item.link || '/dashboard'}
                                    onClick={() => {
                                        if (!item.isRead) markRead(item._id);
                                        setIsOpen(false);
                                    }}
                                    className={`block p-3.5 transition hover:bg-gray-50 ${
                                        !item.isRead ? 'bg-emerald-50/40' : 'bg-white'
                                    }`}
                                >
                                    <div className="flex items-start gap-3">
                                        <span className="text-lg flex-shrink-0 mt-0.5">
                                            {getNotificationIcon(item.type)}
                                        </span>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-1 mb-0.5">
                                                <h4
                                                    className={`text-xs font-bold line-clamp-1 ${
                                                        !item.isRead ? 'text-gray-900' : 'text-gray-600'
                                                    }`}
                                                >
                                                    {item.title}
                                                </h4>
                                                <span className="text-[10px] text-gray-400 whitespace-nowrap">
                                                    {formatTime(item.createdAt)}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                                                {item.message}
                                            </p>
                                        </div>
                                        {!item.isRead && (
                                            <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0 self-center"></span>
                                        )}
                                    </div>
                                </Link>
                            ))
                        )}
                    </div>

                    <div className="p-3 border-t border-gray-100 flex items-center justify-between bg-gray-50/50 text-xs font-bold">
                        <Link
                            href="/notifications"
                            onClick={() => setIsOpen(false)}
                            className="text-emerald-600 hover:text-emerald-700 hover:underline"
                        >
                            All Notifications ({notifications.length})
                        </Link>
                        <Link
                            href="/dashboard"
                            onClick={() => setIsOpen(false)}
                            className="text-gray-600 hover:text-emerald-600"
                        >
                            Dashboard &rarr;
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );
}
