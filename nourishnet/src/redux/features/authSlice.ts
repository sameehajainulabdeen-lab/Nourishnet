import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface User {
    _id: string;
    name: string;
    email: string;
    role: 'INDIVIDUAL' | 'BUSINESS' | 'NGO' | 'ADMIN' | string;
    phone?: string;
    organizationName?: string;
    isVerified?: boolean;
    avgRating?: number;
    reviewCount?: number;
    address?: {
        line1?: string;
        city?: string;
        state?: string;
        postalCode?: string;
        country?: string;
    };
}

interface AuthState {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    isHydrated: boolean;
}

const initialState: AuthState = {
    user: null,
    token: null,
    isAuthenticated: false,
    isHydrated: false,
};

const authSlice = createSlice({
    name: 'auth',
    initialState,
    reducers: {
        setCredentials: (state, action: PayloadAction<{ user: User; token: string }>) => {
            state.user = action.payload.user;
            state.token = action.payload.token;
            state.isAuthenticated = true;
            state.isHydrated = true;
            if (typeof window !== 'undefined') {
                localStorage.setItem('token', action.payload.token);
                localStorage.setItem('user', JSON.stringify(action.payload.user));
            }
        },
        updateUser: (state, action: PayloadAction<Partial<User>>) => {
            if (state.user) {
                state.user = { ...state.user, ...action.payload };
                if (typeof window !== 'undefined') {
                    localStorage.setItem('user', JSON.stringify(state.user));
                }
            }
        },
        logout: (state) => {
            state.user = null;
            state.token = null;
            state.isAuthenticated = false;
            state.isHydrated = true;
            if (typeof window !== 'undefined') {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
            }
        },
        loadUser: (state) => {
            if (typeof window !== 'undefined') {
                try {
                    const token = localStorage.getItem('token');
                    const user = localStorage.getItem('user');
                    if (token && user) {
                        state.token = token;
                        state.user = JSON.parse(user);
                        state.isAuthenticated = true;
                    }
                } catch {
                    localStorage.removeItem('token');
                    localStorage.removeItem('user');
                }
            }
            state.isHydrated = true;
        },
    },
});

export const { setCredentials, updateUser, logout, loadUser } = authSlice.actions;
export default authSlice.reducer;
