import { Link } from 'react-router-dom';

import { useTranslation } from 'react-i18next';
import type { Manga } from '../types/manga';
import './MangaCard.css';

interface MangaCardProps {
    manga: Manga;
}

// Inline book SVG icon for the "香香" quick-link
function BookIcon({ disabled }: { disabled: boolean }) {
    return (
        <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ opacity: disabled ? 0.3 : 1 }}
        >
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            <path d="M8 7h6" />
            <path d="M8 11h4" />
        </svg>
    );
}

export function MangaCard({ manga }: MangaCardProps) {
    const { t } = useTranslation();
    const authorName = manga.authors?.length > 0 ? manga.authors[0].name : '';

    // Find the "香香" external link
    const xiangxiangLink = manga.external_links?.find(l => l.label === '香香');
    const hasXiangxiang = !!xiangxiangLink;

    const handleXiangxiangClick = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (hasXiangxiang && xiangxiangLink) {
            window.open(xiangxiangLink.url, '_blank', 'noopener,noreferrer');
        }
    };

    return (
        <Link to={`/manga/${manga.id}`} className="manga-card card">
            <div className="card-cover-wrapper">
                {manga.display_cover ? (
                    <img
                        src={`/images/${manga.display_cover}`}
                        alt={manga.display_title}
                        className="card-cover"
                        loading="lazy"
                    />
                ) : (
                    <div className="card-cover-placeholder">
                        <span>{t('detail.no_cover')}</span>
                    </div>
                )}



                <div className={`card-status badge status-${manga.serialization_status}`}>
                    {t(`status.${manga.serialization_status}`) || manga.serialization_status}
                </div>
            </div>

            <div className="card-info">
                <div className="flex items-center gap-1">
                    <h3 className="card-title truncate flex-1" title={manga.display_title}>
                        {manga.display_title}
                    </h3>
                    <button
                        className={`quick-link-btn ${hasXiangxiang ? 'active' : 'disabled'}`}
                        onClick={handleXiangxiangClick}
                        title={hasXiangxiang ? '在香香腐宅中打开' : '无香香链接'}
                        type="button"
                    >
                        <BookIcon disabled={!hasXiangxiang} />
                    </button>
                </div>
                {authorName && (
                    <p className="card-author truncate" title={authorName}>
                        {authorName}
                    </p>
                )}

                <div className="card-progress mt-2">
                    <div className="flex justify-between items-center text-xs text-muted mb-1">
                        <span>{manga.reading_progress || 0} / {manga.latest_chapter || '?'}</span>
                        {manga.latest_chapter && manga.latest_chapter > 0 && (
                            <span className="font-bold text-primary">{Math.min(100, Math.round(((manga.reading_progress || 0) / manga.latest_chapter) * 100))}%</span>
                        )}
                    </div>
                    {manga.latest_chapter && manga.latest_chapter > 0 && (
                        <div className="progress-bar-bg-small">
                            <div
                                className="progress-bar-fill-small"
                                style={{ width: `${Math.min(100, Math.round(((manga.reading_progress || 0) / manga.latest_chapter) * 100))}%` }}
                            ></div>
                        </div>
                    )}
                </div>
            </div>
        </Link>
    );
}
