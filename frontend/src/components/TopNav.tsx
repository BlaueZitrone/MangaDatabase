import { Menu, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './TopNav.css';

interface TopNavProps {
    toggleSidebar: () => void;
}

export function TopNav({ toggleSidebar }: TopNavProps) {
    const { t, i18n } = useTranslation();

    const toggleLang = () => {
        i18n.changeLanguage(i18n.language === 'zh' ? 'en' : 'zh');
    };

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
                    />
                </div>
            </div>

            <div className="nav-right">
                <button className="lang-toggle" onClick={toggleLang}>
                    {i18n.language === 'zh' ? 'EN' : '中'}
                </button>
            </div>
        </header>
    );
}
