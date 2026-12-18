'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useRouter } from 'next/navigation';

export interface NotificationItem {
    _id: string;
    title: string;
    message: string;
    type: string;
    link?: string;
    isRead: boolean;
    createdAt: string;
    senderId?: {
        _id: string;
        name: string;
        role?: string;
    };
}

interface SocketContextValue {
    socket: Socket | null;
    connected: boolean;
    notifications: NotificationItem[];
    unreadCount: number;
    soundEnabled: boolean;
    browserAlertsEnabled: boolean;
    toggleSound: () => void;
    requestBrowserAlerts: () => Promise<void>;
    playNotificationSound: () => void;
    refreshNotifications: () => Promise<void>;
    markRead: (id: string) => Promise<void>;
    markAllRead: () => Promise<void>;
}

const SocketContext = createContext<SocketContextValue>({
    socket: null,
    connected: false,
    notifications: [],
    unreadCount: 0,
    soundEnabled: true,
    browserAlertsEnabled: false,
    toggleSound: () => {},
    requestBrowserAlerts: async () => {},
    playNotificationSound: () => {},
    refreshNotifications: async () => {},
    markRead: async () => {},
    markAllRead: async () => {},
});

export function useSocket() {
    return useContext(SocketContext);
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
    const { token, isAuthenticated } = useSelector((state: RootState) => state.auth);
    const router = useRouter();

    const [socket, setSocket] = useState<Socket | null>(null);
    const [connected, setConnected] = useState(false);
    const [notifications, setNotifications] = useState<NotificationItem[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(false);

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const soundEnabledRef = useRef(true);
    const knownIdsRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        soundEnabledRef.current = soundEnabled;
    }, [soundEnabled]);

    // Initialize /notification.mp3.mpeg + Browser Notification permission check
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const savedPref = localStorage.getItem('nourishnet_sound');
        if (savedPref === 'muted') {
            setSoundEnabled(false);
            soundEnabledRef.current = false;
        }

        if ('Notification' in window && window.Notification.permission === 'granted') {
            setBrowserAlertsEnabled(true);
        }

        const audio = new Audio('/notification.mp3.mpeg');
        audio.preload = 'auto';
        audio.volume = 0.85;
        audioRef.current = audio;

        const unlockAudio = () => {
            if (!audioRef.current) return;
            const prevVol = audioRef.current.volume;
            audioRef.current.volume = 0;
            audioRef.current
                .play()
                .then(() => {
                    if (audioRef.current) {
                        audioRef.current.pause();
                        audioRef.current.currentTime = 0;
                        audioRef.current.volume = prevVol;
                    }
                })
                .catch(() => {
                    if (audioRef.current) audioRef.current.volume = prevVol;
                });
            window.removeEventListener('pointerdown', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };

        window.addEventListener('pointerdown', unlockAudio, { once: true });
        window.addEventListener('keydown', unlockAudio, { once: true });

        return () => {
            window.removeEventListener('pointerdown', unlockAudio);
            window.removeEventListener('keydown', unlockAudio);
        };
    }, []);

    const playNotificationSound = useCallback(() => {
        if (!soundEnabledRef.current || !audioRef.current) return;
        try {
            audioRef.current.currentTime = 0;
            audioRef.current.volume = 0.85;
            audioRef.current.play().catch((err) => {
                console.debug('Audio autoplay pending user click:', err?.message);
            });
        } catch {
            // Ignore audio playback errors
        }
    }, []);

    const toggleSound = useCallback(() => {
        setSoundEnabled((prev) => {
            const nextVal = !prev;
            soundEnabledRef.current = nextVal;
            if (typeof window !== 'undefined') {
                localStorage.setItem('nourishnet_sound', nextVal ? 'on' : 'muted');
            }
            if (nextVal && audioRef.current) {
                audioRef.current.currentTime = 0;
                audioRef.current.volume = 0.6;
                audioRef.current.play().catch(() => {});
            }
            return nextVal;
        });
    }, []);

    const requestBrowserAlerts = useCallback(async () => {
        if (typeof window === 'undefined' || !('Notification' in window)) {
            toast.info('Desktop browser notifications are not supported in this browser.');
            return;
        }
        try {
            const perm = await window.Notification.requestPermission();
            if (perm === 'granted') {
                setBrowserAlertsEnabled(true);
                toast.success('Desktop alerts enabled!');
            } else {
                setBrowserAlertsEnabled(false);
                toast.warning('Desktop alerts permission was blocked by browser settings.');
            }
        } catch {
            // Ignore
        }
    }, []);

    const refreshNotifications = useCallback(async () => {
        if (!token) {
            setNotifications([]);
            setUnreadCount(0);
            knownIdsRef.current.clear();
            return;
        }
        try {
            const res = await axios.get('/api/notifications', {
                headers: { Authorization: `Bearer ${token}` },
            });
            const list: NotificationItem[] = res.data.notifications || [];
            for (const item of list) {
                knownIdsRef.current.add(item._id);
            }
            setNotifications(list);
            setUnreadCount(res.data.unreadCount || 0);
        } catch {
            // Ignore transient auth/network errors
        }
    }, [token]);

    const markRead = useCallback(
        async (id: string) => {
            if (!token) return;
            try {
                await axios.patch(
                    '/api/notifications',
                    { id },
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                setNotifications((prev) =>
                    prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
                );
                setUnreadCount((prev) => Math.max(0, prev - 1));
            } catch (err) {
                console.error('Failed to mark notification read:', err);
            }
        },
        [token]
    );

    const markAllRead = useCallback(async () => {
        if (!token) return;
        try {
            await axios.patch(
                '/api/notifications',
                { markAll: true },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
            setUnreadCount(0);
        } catch (err) {
            console.error('Failed to mark all notifications read:', err);
        }
    }, [token]);

    // Sync notifications on login, window focus, and 25s fallback interval
    useEffect(() => {
        if (!isAuthenticated || !token) {
            setNotifications([]);
            setUnreadCount(0);
            knownIdsRef.current.clear();
            return;
        }

        refreshNotifications();

        const onFocus = () => refreshNotifications();
        window.addEventListener('focus', onFocus);
        const timer = setInterval(refreshNotifications, 25000);

        return () => {
            window.removeEventListener('focus', onFocus);
            clearInterval(timer);
        };
    }, [isAuthenticated, token, refreshNotifications]);

    // Manage Socket.IO connection
    useEffect(() => {
        const socketInstance = io({
            path: '/api/socket_io',
            auth: token ? { token } : undefined,
            transports: ['polling', 'websocket'],
            reconnectionAttempts: 15,
            reconnectionDelay: 1000,
        });

        socketInstance.on('connect', () => {
            setConnected(true);
            if (token) {
                socketInstance.emit('authenticate', token);
            }
        });

        socketInstance.on('disconnect', () => {
            setConnected(false);
        });

        socketInstance.on('notification:new', (incoming: NotificationItem) => {
            if (!incoming?._id) return;
            const isDuplicate = knownIdsRef.current.has(incoming._id);
            knownIdsRef.current.add(incoming._id);

            setNotifications((prev) => {
                if (prev.some((n) => n._id === incoming._id)) return prev;
                return [incoming, ...prev].slice(0, 50);
            });

            if (!isDuplicate) {
                setUnreadCount((prev) => prev + 1);
                playNotificationSound();

                // In-app interactive toast alert
                toast.info(
                    <div
                        onClick={() => {
                            if (incoming.link) router.push(incoming.link);
                        }}
                        className="cursor-pointer"
                    >
                        <p className="font-bold text-xs text-gray-900">{incoming.title}</p>
                        <p className="text-xs text-gray-600 line-clamp-2 mt-0.5">{incoming.message}</p>
                    </div>,
                    {
                        toastId: incoming._id,
                        icon: <span>🔔</span>,
                    }
                );

                // Optional native browser desktop notification
                if (
                    typeof window !== 'undefined' &&
                    'Notification' in window &&
                    window.Notification.permission === 'granted' &&
                    document.hidden
                ) {
                    try {
                        const nativeNotif = new window.Notification(incoming.title, {
                            body: incoming.message,
                        });
                        nativeNotif.onclick = () => {
                            window.focus();
                            if (incoming.link) router.push(incoming.link);
                        };
                    } catch {
                        // Ignore
                    }
                }
            }
        });

        setSocket(socketInstance);

        return () => {
            socketInstance.disconnect();
            setConnected(false);
        };
    }, [token, playNotificationSound, router]);

    return (
        <SocketContext.Provider
            value={{
                socket,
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
            }}
        >
            {children}
        </SocketContext.Provider>
    );
}
