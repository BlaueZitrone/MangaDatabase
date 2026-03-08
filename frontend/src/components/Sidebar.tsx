import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, Users, PlusCircle, Settings } from 'lucide-react';
import classNames from 'classnames';
import './Sidebar.css';

interface SidebarProps {
    isOpen: boolean;
}

export function Sidebar({ isOpen }: SidebarProps) {
    const { t } = useTranslation();

    const navItems = [
        { to: '/', icon: BookOpen, label: t('nav.home') },
        { to: '/authors', icon: Users, label: t('nav.authors') },
        { to: '/add', icon: PlusCircle, label: t('nav.add_manga') },
        { to: '/settings', icon: Settings, label: t('nav.settings') },
    ];

    return (
        <aside className={classNames('sidebar', { 'sidebar-closed': !isOpen })}>
            <div className="sidebar-header">
                <div className="logo-icon">M</div>
                {isOpen && <span className="logo-text">{t('nav.mangadb')}</span>}
            </div>

            <nav className="sidebar-nav">
                {navItems.map((item) => (
                    <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) => classNames('nav-link', { active: isActive })}
                        title={!isOpen ? item.label : undefined}
                    >
                        <item.icon className="nav-icon" size={20} />
                        {isOpen && <span className="nav-label">{item.label}</span>}
                    </NavLink>
                ))}
            </nav>
        </aside>
    );
}
