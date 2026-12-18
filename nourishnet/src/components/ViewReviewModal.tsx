'use client';

interface ReviewRecord {
    _id: string;
    rating: number;
    comment: string;
    roleOfReviewer: 'DONOR' | 'RECIPIENT';
    createdAt: string;
    reviewerId?: {
        name: string;
        organizationName?: string;
    };
}

interface ViewReviewModalProps {
    isOpen: boolean;
    onClose: () => void;
    listingTitle: string;
    counterpartName: string;
    myReview: ReviewRecord | null;
    receivedReview: ReviewRecord | null;
    onLeaveReview?: () => void;
}

export default function ViewReviewModal({
    isOpen,
    onClose,
    listingTitle,
    counterpartName,
    myReview,
    receivedReview,
    onLeaveReview,
}: ViewReviewModalProps) {
    if (!isOpen) return null;

    const renderStars = (val: number) => (
        <span className="text-amber-400 text-base tracking-wide">
            {[1, 2, 3, 4, 5].map((s) => (s <= val ? '★' : '☆')).join('')}
        </span>
    );

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-gray-100 relative max-h-[90dvh] overflow-y-auto">
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-lg font-bold w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center"
                >
                    ✕
                </button>

                <div className="mb-6 pr-6">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                        Community Trust Feedback
                    </span>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 mt-2 line-clamp-2">
                        {listingTitle}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Handover with <span className="font-semibold text-gray-800">{counterpartName}</span>
                    </p>
                </div>

                <div className="space-y-4">
                    {receivedReview ? (
                        <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                <span className="text-xs font-bold text-emerald-900">
                                    Review Received from{' '}
                                    {receivedReview.reviewerId?.organizationName ||
                                        receivedReview.reviewerId?.name ||
                                        counterpartName}
                                </span>
                                {renderStars(receivedReview.rating)}
                            </div>
                            <p className="text-sm text-gray-700 italic bg-white p-3 rounded-xl border border-emerald-100">
                                &ldquo;{receivedReview.comment}&rdquo;
                            </p>
                            <p className="text-[10px] text-emerald-700 mt-2 text-right">
                                {new Date(receivedReview.createdAt).toLocaleDateString()}
                            </p>
                        </div>
                    ) : (
                        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 text-xs text-gray-500">
                            {counterpartName} has not submitted a review for this handover yet.
                        </div>
                    )}

                    {myReview ? (
                        <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                <span className="text-xs font-bold text-blue-900">Your Submitted Review</span>
                                {renderStars(myReview.rating)}
                            </div>
                            <p className="text-sm text-gray-700 italic bg-white p-3 rounded-xl border border-blue-100">
                                &ldquo;{myReview.comment}&rdquo;
                            </p>
                            <p className="text-[10px] text-blue-700 mt-2 text-right">
                                {new Date(myReview.createdAt).toLocaleDateString()}
                            </p>
                        </div>
                    ) : (
                        onLeaveReview && (
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onLeaveReview();
                                }}
                                className="w-full py-3 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-2xl text-sm shadow-sm transition flex items-center justify-center gap-1.5"
                            >
                                <span>⭐</span> Leave Your Review for {counterpartName}
                            </button>
                        )
                    )}
                </div>

                <div className="mt-6">
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
