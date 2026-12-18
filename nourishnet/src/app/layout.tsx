import type { Metadata } from 'next';
import './globals.css';
import 'react-toastify/dist/ReactToastify.css';
import { ReduxProvider } from '@/redux/provider';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
    title: 'NourishNet | Community-Driven Food Redistribution & AI Rescue',
    description:
        'Connect surplus food donors with local recipients and NGOs in real time. AI-assisted food safety, geospatial search, live Socket.IO chat, and environmental impact tracking.',
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en">
            <body className="antialiased min-h-screen flex flex-col bg-slate-50 text-slate-900">
                <ReduxProvider>
                    <Navbar />
                    <main className="container mx-auto px-3 sm:px-4 py-3 sm:py-4 flex-1">
                        {children}
                    </main>
                    <Footer />
                </ReduxProvider>
            </body>
        </html>
    );
}
