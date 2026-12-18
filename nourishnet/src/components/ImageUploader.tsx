'use client';

import { useState, useRef } from 'react';
import axios from 'axios';

interface ImageUploaderProps {
    token: string | null;
    imageUrls: string[];
    onChange: (urls: string[]) => void;
    maxImages?: number;
}

export default function ImageUploader({
    token,
    imageUrls,
    onChange,
    maxImages = 3
}: ImageUploaderProps) {
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = async (files: FileList | null) => {
        if (!files || files.length === 0) return;

        if (imageUrls.length >= maxImages) {
            setError(`Maximum limit of ${maxImages} images reached.`);
            return;
        }

        const file = files[0];
        if (!file.type.startsWith('image/')) {
            setError('Please select a valid image file (JPEG, PNG, WEBP, GIF).');
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setError('Image file must be under 5 MB in size.');
            return;
        }

        setUploading(true);
        setError('');

        try {
            const formData = new FormData();
            formData.append('file', file);

            const res = await axios.post('/api/upload', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                    Authorization: `Bearer ${token}`
                }
            });

            const uploadedUrl = res.data.url;
            onChange([...imageUrls, uploadedUrl]);
        } catch (err: any) {
            setError(err.response?.data?.error || 'Failed to upload image. Please try again.');
        } finally {
            setUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    const handleRemoveImage = (indexToRemove: number) => {
        const updated = imageUrls.filter((_, idx) => idx !== indexToRemove);
        onChange(updated);
    };

    return (
        <div className="space-y-3">
            <label className="block text-sm font-semibold text-gray-700">
                Food Photos <span className="text-xs text-gray-400 font-normal">({imageUrls.length}/{maxImages} uploaded)</span>
            </label>

            {/* Drag & Drop Upload Zone */}
            {imageUrls.length < maxImages && (
                <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-gray-200 hover:border-emerald-400 rounded-2xl p-6 text-center cursor-pointer transition bg-gray-50/50 hover:bg-emerald-50/30 group"
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => handleFileSelect(e.target.files)}
                        disabled={uploading}
                    />
                    <div className="text-3xl mb-2 group-hover:scale-110 transition-transform">📷</div>
                    <p className="text-sm font-bold text-gray-700 group-hover:text-emerald-700">
                        {uploading ? 'Uploading Photo...' : 'Click to Upload Food Photo'}
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                        PNG, JPG, or WEBP up to 5MB (Clear photos help recipients verify safety)
                    </p>
                </div>
            )}

            {error && (
                <p className="text-xs text-red-600 font-medium bg-red-50 p-2 rounded-lg border border-red-100">
                    {error}
                </p>
            )}

            {/* Thumbnail Preview Grid */}
            {imageUrls.length > 0 && (
                <div className="grid grid-cols-3 gap-3 pt-2">
                    {imageUrls.map((url, idx) => (
                        <div key={idx} className="relative group rounded-xl overflow-hidden border border-gray-200 aspect-video bg-gray-100 shadow-sm">
                            <img
                                src={url}
                                alt={`Food preview ${idx + 1}`}
                                className="w-full h-full object-cover"
                            />
                            <button
                                type="button"
                                onClick={() => handleRemoveImage(idx)}
                                title="Remove photo"
                                className="absolute top-1.5 right-1.5 bg-red-600 hover:bg-red-700 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold shadow-md transition"
                            >
                                ✕
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
