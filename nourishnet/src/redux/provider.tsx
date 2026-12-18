'use client';

import { Provider, useDispatch } from 'react-redux';
import { store } from './store';
import { loadUser } from './features/authSlice';
import { useEffect } from 'react';
import { SocketProvider } from '@/components/SocketProvider';
import { ToastContainer } from 'react-toastify';

function AuthLoader({ children }: { children: React.ReactNode }) {
    const dispatch = useDispatch();
    useEffect(() => {
        dispatch(loadUser());
    }, [dispatch]);
    return <>{children}</>;
}

export function ReduxProvider({ children }: { children: React.ReactNode }) {
    return (
        <Provider store={store}>
            <AuthLoader>
                <SocketProvider>
                    {children}
                    <ToastContainer
                        position="bottom-right"
                        autoClose={4500}
                        hideProgressBar={false}
                        newestOnTop
                        closeOnClick
                        pauseOnHover
                        theme="light"
                    />
                </SocketProvider>
            </AuthLoader>
        </Provider>
    );
}
