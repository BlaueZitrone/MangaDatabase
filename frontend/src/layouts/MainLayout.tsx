import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { TopNav } from '../components/TopNav';

export function MainLayout() {
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    const toggleSidebar = () => {
        setIsSidebarOpen(prev => !prev);
    };

    return (
        <div className="app-container">
            <Sidebar isOpen={isSidebarOpen} />

            <div className="main-wrapper">
                <TopNav toggleSidebar={toggleSidebar} />

                <main className="content-area">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}
