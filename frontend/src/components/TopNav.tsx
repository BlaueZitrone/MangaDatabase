import { useState, useRef, useEffect } from 'react';
import { Menu, Search, LayoutGrid, ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearch } from '../contexts/SearchContext';
import './TopNav.css';

interface TopNavProps {
    toggleSidebar: () => void;
}

// Service list — add more entries here as needed
const SERVICES = [
    { name: 'Arcteryx Monitor', subtitle: '服装库存监控系统', emoji: '🧥', port: 5174 },
];

export function TopNav({ toggleSidebar }: TopNavProps) {
    const { t, i18n } = useTranslation();
    const { search, setSearch } = useSearch();
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const toggleLang = () => {
        i18n.changeLanguage(i18n.language === 'zh' ? 'en' : 'zh');
    };

    // Build URL preserving hostname (works for localhost and LAN IP)
    const serviceUrl = (port: number) => {
        const { protocol, hostname } = window.location;
        return `${protocol}//${hostname}:${port}`;
    };

    // Close dropdown when clicking outside
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    return (
        <header className="top-nav">
            <div className="nav-left">
                <button className="btn-icon" onClick={toggleSidebar}>
                    <Menu size={20} />
                </button>

                <div className="search-bar">
                    <Search size={18} className="search-icon" />
                    <input
                        type="text"
                        placeholder={t('common.search')}
                        className="search-input"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>

            <div className="nav-right">
                {/* Services Dropdown — hover triggered */}
                <div
                    className="services-menu"
                    ref={menuRef}
                    onMouseEnter={() => setMenuOpen(true)}
                    onMouseLeave={() => setMenuOpen(false)}
                >
                    <button
                        className={`services-trigger ${menuOpen ? 'active' : ''}`}
                        title="其他服务"
                    >
                        <LayoutGrid size={16} />
                        <span className="services-trigger-label">其他服务</span>
                        <span className={`services-chevron ${menuOpen ? 'open' : ''}`}>∧</span>
                    </button>

                    {menuOpen && (
                        <div className="services-dropdown">
                            {SERVICES.map(svc => (
                                <a
                                    key={svc.name}
                                    href={serviceUrl(svc.port)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="services-item"
                                >
                                    <span className="services-item-emoji">{svc.emoji}</span>
                                    <span className="services-item-text">
                                        <span className="services-item-name">{svc.name}</span>
                                        <span className="services-item-sub">{svc.subtitle}</span>
                                    </span>
                                    <ExternalLink size={13} className="services-item-icon" />
                                </a>
                            ))}
                        </div>
                    )}
                </div>

                <button className="lang-toggle" onClick={toggleLang}>
                    {i18n.language === 'zh' ? 'EN' : '中'}
                </button>
            </div>
        </header>
    );
}
