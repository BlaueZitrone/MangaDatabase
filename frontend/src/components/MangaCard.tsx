import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Manga } from '../types/manga';
import './MangaCard.css';

interface MangaCardProps {
    manga: Manga;
}

export function MangaCard({ manga }: MangaCardProps) {
    const { t } = useTranslation();
    const authorName = manga.authors?.length > 0 ? manga.authors[0].name : '';
    const score = manga.rating?.overall_enjoyment;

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

                {score && (
                    <div className="card-score badge">
                        <Star size={12} fill="currentColor" />
                        <span>{score}</span>
                    </div>
                )}

                <div className={`card-status badge status-${manga.serialization_status}`}>
                    {t(`status.${manga.serialization_status}`) || manga.serialization_status}
                </div>
            </div>

            <div className="card-info">
                <h3 className="card-title truncate" title={manga.display_title}>
                    {manga.display_title}
                </h3>
                {authorName && (
                    <p className="card-author truncate" title={authorName}>
                        {authorName}
                    </p>
                )}
            </div>
        </Link>
    );
}
