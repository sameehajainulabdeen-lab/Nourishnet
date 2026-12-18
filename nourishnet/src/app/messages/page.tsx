'use client';

import { useState, useEffect, useRef, Suspense, useCallback } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useSocket } from '@/components/SocketProvider';
import { toast } from 'react-toastify';

interface MessageItem {
    _id: string;
    requestId: string;
    senderId: {
        _id: string;
        name: string;
        role?: string;
    };
    recipientId: string;
    content: string;
    isRead: boolean;
    createdAt: string;
}

interface ConversationItem {
    _id: string;
    status: string;
    listingId: {
        _id: string;
        title: string;
        donorId: {
            _id: string;
            name: string;
            organizationName?: string;
        } | string;
    };
    recipientId: {
        _id: string;
        name: string;
        organizationName?: string;
        email: string;
    };
    updatedAt: string;
    createdAt: string;
}

function MessagesContent() {
    const { token, isAuthenticated, isHydrated, user } = useSelector((state: RootState) => state.auth);
    const { socket, connected } = useSocket();
    const router = useRouter();
    const searchParams = useSearchParams();
    const paramRequestId = searchParams.get('requestId');

    const [conversations, setConversations] = useState<ConversationItem[]>([]);
    const [selectedRequestId, setSelectedRequestId] = useState<string | null>(paramRequestId);
    const [mobileShowThread, setMobileShowThread] = useState<boolean>(Boolean(paramRequestId));
    const [activeRequestDetails, setActiveRequestDetails] = useState<any>(null);
    const [messages, setMessages] = useState<MessageItem[]>([]);
    const [newMessage, setNewMessage] = useState('');
    const [loadingConversations, setLoadingConversations] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sending, setSending] = useState(false);

    // Real-time typing indicator, unread threads & AI quick replies
    const [partnerTyping, setPartnerTyping] = useState<string | null>(null);
    const [unreadByThread, setUnreadByThread] = useState<Record<string, boolean>>({});
    const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
    const [loadingAi, setLoadingAi] = useState(false);

    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (!isHydrated) return;
        if (!isAuthenticated) {
            router.push('/login');
        }
    }, [isHydrated, isAuthenticated, router]);

    const fetchConversations = useCallback(async () => {
        if (!token) return;
        try {
            setLoadingConversations(true);
            const res = await axios.get('/api/messages', {
                headers: { Authorization: `Bearer ${token}` },
            });
            const convs = res.data.conversations || [];
            setConversations(convs);

            if (!selectedRequestId && convs.length > 0) {
                setSelectedRequestId(convs[0]._id);
            }
        } catch (err) {
            console.error('Failed to load conversations:', err);
        } finally {
            setLoadingConversations(false);
        }
    }, [token, selectedRequestId]);

    useEffect(() => {
        if (token) {
            fetchConversations();
        }
    }, [token]);

    useEffect(() => {
        if (paramRequestId) {
            setSelectedRequestId(paramRequestId);
            setMobileShowThread(true);
        }
    }, [paramRequestId]);

    const fetchMessages = useCallback(
        async (reqId: string) => {
            if (!token) return;
            setLoadingMessages(true);
            try {
                const res = await axios.get(`/api/messages?requestId=${reqId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setMessages(res.data.messages || []);
                setActiveRequestDetails(res.data.request || null);
            } catch (err) {
                console.error('Failed to load messages:', err);
                toast.error('Failed to load chat history.');
            } finally {
                setLoadingMessages(false);
            }
        },
        [token]
    );

    // Join Socket.IO room & mark read
    useEffect(() => {
        if (!token || !selectedRequestId) return;

        fetchMessages(selectedRequestId);
        setAiSuggestions([]);
        setPartnerTyping(null);
        setUnreadByThread((prev) => ({ ...prev, [selectedRequestId]: false }));

        if (socket) {
            socket.emit('join_request', selectedRequestId);
            socket.emit('mark_read', { requestId: selectedRequestId });
        }

        return () => {
            if (socket) {
                socket.emit('leave_request', selectedRequestId);
            }
        };
    }, [token, selectedRequestId, socket, fetchMessages]);

    // Real-time Socket.IO incoming messages, read receipts & typing indicator
    useEffect(() => {
        if (!socket) return;

        const handleIncomingMessage = (incoming: MessageItem) => {
            if (incoming.requestId !== selectedRequestId) {
                setUnreadByThread((prev) => ({ ...prev, [incoming.requestId]: true }));
                fetchConversations();
                return;
            }
            setMessages((prev) => {
                if (prev.some((m) => m._id === incoming._id)) return prev;
                return [...prev, incoming];
            });
            setPartnerTyping(null);
            if (incoming.senderId?._id !== user?._id) {
                socket.emit('mark_read', { requestId: selectedRequestId });
            }
        };

        const handleReadReceipt = (payload: { requestId: string; readerId: string | null }) => {
            if (payload.requestId !== selectedRequestId) return;
            if (payload.readerId && payload.readerId === user?._id) return;
            setMessages((prev) => prev.map((m) => ({ ...m, isRead: true })));
        };

        const handleTyping = (payload: { requestId: string; isTyping: boolean; senderId: string; senderName: string }) => {
            if (payload.requestId !== selectedRequestId) return;
            if (payload.senderId === user?._id) return;
            setPartnerTyping(payload.isTyping ? payload.senderName : null);
        };

        socket.on('message:new', handleIncomingMessage);
        socket.on('message:read', handleReadReceipt);
        socket.on('typing', handleTyping);

        return () => {
            socket.off('message:new', handleIncomingMessage);
            socket.off('message:read', handleReadReceipt);
            socket.off('typing', handleTyping);
        };
    }, [socket, selectedRequestId, user?._id, fetchConversations]);

    // Scroll ONLY inside the inner message box (never scroll browser page)
    useEffect(() => {
        const container = messagesContainerRef.current;
        if (container) {
            container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
        }
    }, [messages, partnerTyping]);

    const handleInputChange = (val: string) => {
        setNewMessage(val);
        if (socket && selectedRequestId) {
            socket.emit('typing', {
                requestId: selectedRequestId,
                isTyping: val.trim().length > 0,
                senderName: user?.name || 'Partner',
            });
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            typingTimeoutRef.current = setTimeout(() => {
                socket.emit('typing', {
                    requestId: selectedRequestId,
                    isTyping: false,
                    senderName: user?.name || 'Partner',
                });
            }, 2000);
        }
    };

    const handleFetchAiReplies = async () => {
        if (!selectedRequestId || !token) return;
        setLoadingAi(true);
        try {
            const res = await axios.post(
                '/api/ai/chat-suggest',
                { requestId: selectedRequestId },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            setAiSuggestions(res.data.suggestions || []);
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Could not generate AI suggestions');
        } finally {
            setLoadingAi(false);
        }
    };

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newMessage.trim() || !selectedRequestId || sending) return;

        setSending(true);
        try {
            const res = await axios.post(
                '/api/messages',
                {
                    requestId: selectedRequestId,
                    content: newMessage.trim(),
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setMessages((prev) => {
                if (prev.some((m) => m._id === res.data._id)) return prev;
                return [...prev, res.data];
            });
            setNewMessage('');
            setAiSuggestions([]);
            if (socket) {
                socket.emit('typing', {
                    requestId: selectedRequestId,
                    isTyping: false,
                    senderName: user?.name || 'Partner',
                });
            }
        } catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to send message');
        } finally {
            setSending(false);
        }
    };

    if (!isHydrated) {
        return (
            <div className="flex justify-center items-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-emerald-600"></div>
            </div>
        );
    }

    return (
        /* Fixed viewport-locked shell so chat scrolls purely inside inner containers, not page */
        <div className="max-w-6xl mx-auto h-[calc(100dvh-5.25rem)] flex flex-col overflow-hidden">
            {/* Compact Top Header */}
            <div className="flex items-center justify-between gap-2 pb-3 flex-shrink-0">
                <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2 truncate">
                        <span>💬</span> Pickup Coordination Chat
                    </h1>
                    <p className="text-gray-500 text-xs hidden sm:block">
                        Real-time Socket.IO messaging between donors and recipients.
                    </p>
                </div>
                <Link
                    href="/dashboard"
                    className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition whitespace-nowrap flex-shrink-0"
                >
                    &larr; Dashboard
                </Link>
            </div>

            {/* Locked Sticky Split-Pane Chat Box */}
            <div className="flex-1 min-h-0 bg-white rounded-3xl border border-gray-200/80 shadow-xl overflow-hidden grid grid-cols-1 md:grid-cols-3">
                {/* Left Pane: Conversations List (Independent Inner Scroll) */}
                <div
                    className={`${
                        mobileShowThread ? 'hidden md:flex' : 'flex'
                    } flex-col min-h-0 h-full border-r border-gray-100 bg-gray-50/60 overflow-hidden`}
                >
                    <div className="p-3.5 sm:p-4 border-b border-gray-100 bg-white flex items-center justify-between flex-shrink-0">
                        <h2 className="font-bold text-gray-800 text-sm">
                            Conversations ({conversations.length})
                        </h2>
                        <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                connected ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                            }`}
                        >
                            {connected ? '● Socket Live' : 'Connecting'}
                        </span>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-gray-100 overscroll-contain">
                        {loadingConversations ? (
                            <div className="p-8 text-center">
                                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-emerald-600 mx-auto"></div>
                            </div>
                        ) : conversations.length === 0 ? (
                            <div className="p-8 text-center text-gray-400 text-xs">
                                <p className="text-3xl mb-2">📬</p>
                                <p className="font-semibold text-gray-600">No active conversations</p>
                                <p className="mt-1">Threads open automatically once a food request or inquiry is started.</p>
                            </div>
                        ) : (
                            conversations.map((c) => {
                                const isSelected = selectedRequestId === c._id;
                                const donorObj = typeof c.listingId?.donorId === 'object' ? c.listingId?.donorId : null;
                                const donorIdStr = donorObj?._id || (c.listingId?.donorId as string);
                                const isDonor = donorIdStr === user?._id;
                                const counterpartLabel = isDonor
                                    ? c.recipientId?.organizationName || c.recipientId?.name || 'Recipient'
                                    : donorObj?.organizationName || donorObj?.name || 'Community Partner';

                                return (
                                    <div
                                        key={c._id}
                                        onClick={() => {
                                            setSelectedRequestId(c._id);
                                            setMobileShowThread(true);
                                        }}
                                        className={`p-4 transition cursor-pointer ${
                                            isSelected
                                                ? 'bg-emerald-50 border-l-4 border-emerald-600 shadow-sm'
                                                : 'hover:bg-gray-100'
                                        }`}
                                    >
                                        <div className="flex justify-between items-start gap-2 mb-1">
                                            <h3 className="font-bold text-sm text-gray-900 line-clamp-1 flex items-center gap-1.5">
                                                {unreadByThread[c._id] && (
                                                    <span className="w-2 h-2 rounded-full bg-emerald-600 flex-shrink-0 animate-pulse" />
                                                )}
                                                <span>{c.listingId?.title}</span>
                                            </h3>
                                            <span
                                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase whitespace-nowrap ${
                                                    c.status === 'ACCEPTED'
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : c.status === 'COMPLETED'
                                                        ? 'bg-blue-100 text-blue-800'
                                                        : 'bg-amber-100 text-amber-800'
                                                }`}
                                            >
                                                {c.status}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-600 line-clamp-1">👤 {counterpartLabel}</p>
                                        <p className="text-[10px] text-gray-400 mt-1.5 text-right">
                                            {new Date(c.updatedAt || c.createdAt).toLocaleDateString()}
                                        </p>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Right Pane: Sticky Header + Inner Scroll Messages + Sticky Composer */}
                <div
                    className={`${
                        mobileShowThread ? 'flex' : 'hidden md:flex'
                    } md:col-span-2 flex-col min-h-0 h-full bg-white overflow-hidden`}
                >
                    {selectedRequestId ? (
                        <>
                            {/* Sticky Chat Header */}
                            <div className="p-3.5 sm:p-4 border-b border-gray-100 bg-white flex items-center justify-between gap-2 flex-shrink-0">
                                <div className="flex items-center gap-2 min-w-0">
                                    <button
                                        type="button"
                                        onClick={() => setMobileShowThread(false)}
                                        className="md:hidden px-2.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold flex-shrink-0"
                                    >
                                        &larr; Chats
                                    </button>
                                    <div className="min-w-0">
                                        {activeRequestDetails?.listingId ? (
                                            <Link
                                                href={`/listings/${activeRequestDetails.listingId}`}
                                                className="font-bold text-gray-900 text-sm sm:text-base hover:text-emerald-700 transition block truncate"
                                            >
                                                {activeRequestDetails?.listingTitle || 'Food Pickup Coordination'} ↗
                                            </Link>
                                        ) : (
                                            <h2 className="font-bold text-gray-900 text-sm sm:text-base truncate">
                                                {activeRequestDetails?.listingTitle || 'Food Pickup Coordination'}
                                            </h2>
                                        )}
                                        <p className="text-[11px] sm:text-xs text-gray-500 truncate">
                                            <span className="font-semibold text-emerald-700">
                                                {activeRequestDetails?.status || 'Active'}
                                            </span>
                                            {activeRequestDetails?.donorId && (
                                                <>
                                                    {' '}
                                                    • Partner:{' '}
                                                    <span className="font-semibold text-gray-700">
                                                        {activeRequestDetails.donorId === user?._id
                                                            ? activeRequestDetails.recipient?.organizationName ||
                                                              activeRequestDetails.recipient?.name
                                                            : activeRequestDetails.donor?.organizationName ||
                                                              activeRequestDetails.donor?.name ||
                                                              'Community Donor'}
                                                    </span>
                                                </>
                                            )}
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleFetchAiReplies}
                                    disabled={loadingAi}
                                    className="text-[11px] sm:text-xs bg-slate-900 hover:bg-slate-800 text-white px-2.5 sm:px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1 whitespace-nowrap flex-shrink-0"
                                >
                                    <span>✨</span>
                                    <span className="hidden sm:inline">{loadingAi ? 'Thinking...' : 'AI Quick Replies'}</span>
                                    <span className="sm:hidden">AI</span>
                                </button>
                            </div>

                            {/* Inner Scrollable Message Area (Page never scrolls) */}
                            <div
                                ref={messagesContainerRef}
                                className="flex-1 min-h-0 p-4 sm:p-6 overflow-y-auto space-y-4 bg-gray-50/40 overscroll-contain"
                            >
                                {loadingMessages && messages.length === 0 ? (
                                    <div className="py-16 text-center">
                                        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-emerald-600 mx-auto"></div>
                                    </div>
                                ) : messages.length === 0 ? (
                                    <div className="py-16 text-center text-gray-400 text-xs">
                                        <p className="text-4xl mb-2">💬</p>
                                        <p className="font-bold text-gray-600 text-sm">No messages yet</p>
                                        <p className="mt-1">
                                            Coordinate pickup time and entrance instructions below, or tap ✨ AI.
                                        </p>
                                    </div>
                                ) : (
                                    messages.map((m) => {
                                        const isMine =
                                            m.senderId?._id === user?._id || (m.senderId as any) === user?._id;

                                        return (
                                            <div
                                                key={m._id}
                                                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                                            >
                                                <div className="flex items-center gap-1.5 mb-1 px-1">
                                                    <span className="text-[11px] font-bold text-gray-600">
                                                        {isMine ? 'You' : m.senderId?.name || 'Partner'}
                                                    </span>
                                                    <span className="text-[10px] text-gray-400">
                                                        {new Date(m.createdAt).toLocaleTimeString([], {
                                                            hour: '2-digit',
                                                            minute: '2-digit',
                                                        })}
                                                    </span>
                                                </div>

                                                <div
                                                    className={`max-w-[85%] sm:max-w-md px-4 py-2.5 rounded-2xl text-sm leading-relaxed shadow-sm break-words ${
                                                        isMine
                                                            ? 'bg-emerald-600 text-white rounded-br-xs'
                                                            : 'bg-white text-gray-800 border border-gray-200 rounded-bl-xs'
                                                    }`}
                                                >
                                                    {m.content}
                                                </div>

                                                {isMine && (
                                                    <span className="text-[10px] text-gray-400 mt-0.5 px-1">
                                                        {m.isRead ? '✓✓ Read' : '✓ Sent'}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })
                                )}

                                {partnerTyping && (
                                    <div className="text-xs text-emerald-700 italic flex items-center gap-1.5 px-1">
                                        <span className="inline-block w-2 h-2 bg-emerald-500 rounded-full animate-ping"></span>
                                        {partnerTyping} is typing...
                                    </div>
                                )}
                            </div>

                            {/* AI Smart Reply Suggestions */}
                            {aiSuggestions.length > 0 && (
                                <div className="px-3 sm:px-4 py-2 bg-emerald-50/80 border-t border-emerald-100 flex flex-wrap gap-1.5 flex-shrink-0 max-h-28 overflow-y-auto">
                                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider w-full">
                                        ✨ AI Context Suggestions:
                                    </span>
                                    {aiSuggestions.map((s, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => setNewMessage(s)}
                                            className="text-left text-xs bg-white hover:bg-emerald-100 text-emerald-900 px-3 py-1 rounded-xl border border-emerald-200 transition"
                                        >
                                            {s}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Sticky Message Composer */}
                            <form
                                onSubmit={handleSendMessage}
                                className="p-3 sm:p-4 border-t border-gray-100 bg-white flex gap-2 sm:gap-3 flex-shrink-0"
                            >
                                <input
                                    type="text"
                                    value={newMessage}
                                    onChange={(e) => handleInputChange(e.target.value)}
                                    placeholder="Type pickup message..."
                                    disabled={sending}
                                    className="flex-1 min-w-0 px-3.5 sm:px-4 py-2.5 sm:py-3 rounded-2xl border border-gray-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-sm text-gray-800"
                                />
                                <button
                                    type="submit"
                                    disabled={sending || !newMessage.trim()}
                                    className="px-4 sm:px-6 py-2.5 sm:py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold rounded-2xl text-xs sm:text-sm transition shadow-md flex items-center gap-1 flex-shrink-0"
                                >
                                    <span>{sending ? '...' : 'Send'}</span>
                                    <span>&rarr;</span>
                                </button>
                            </form>
                        </>
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-400">
                            <span className="text-5xl mb-3">💬</span>
                            <h3 className="font-bold text-gray-700 text-base mb-1">Your Food Redistribution Inbox</h3>
                            <p className="text-xs max-w-sm">
                                Select an active conversation on the left to coordinate pickup details in real time.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function MessagesPage() {
    return (
        <Suspense
            fallback={
                <div className="flex justify-center items-center min-h-[60vh]">
                    <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-emerald-600"></div>
                </div>
            }
        >
            <MessagesContent />
        </Suspense>
    );
}
