import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { fetchManga } from '../api/client';
import type { Manga } from '../types/manga';
import { RadarChart } from '../components/RadarChart';
import { ArrowLeft, Edit, ExternalLink, BookOpen } from 'lucide-react';
import './MangaDetail.css';

export function MangaDetail() {
    const { id } = useParams<{ id: string }>();
    const { t, i18n } = useTranslation();

    const [manga, setManga] = useState<Manga | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const progressPercentage = manga?.latest_chapter && manga.latest_chapter > 0
        ? Math.min(100, Math.round(((manga.reading_progress || 0) / manga.latest_chapter) * 100))
        : 0;

    useEffect(() => {
        if (!id) return;

        const loadData = async () => {
            try {
                setLoading(true);
                const data = await fetchManga(id);
                setManga(data);
            } catch (err: unknown) {
                setError(err instanceof Error ? err.message : 'Failed to load manga');
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [id]);

    if (loading) {
        return <div className="p-12 text-center text-muted">{t('common.loading')}</div>;
    }

    if (error || !manga) {
        return (
            <div className="p-12 text-center">
                <div className="text-danger mb-4">{error || 'Manga not found'}</div>
                <Link to="/" className="btn btn-primary"><ArrowLeft size={16} /> {t('detail.back_to_library')}</Link>
            </div>
        );
    }

    return (
        <div className="manga-detail animate-fade-in">
            <div className="detail-header mb-6 flex justify-between items-center">
                <Link to="/" className="btn btn-ghost">
                    <ArrowLeft size={18} /> Back
                </Link>
                <Link to={`/manga/edit/${manga.id}`} className="btn btn-primary">
                    <Edit size={16} /> Edit Manga
                </Link>
            </div>

            <div className="detail-content">
                <div className="detail-sidebar">
                    <div className="cover-large card">
                        {manga.display_cover ? (
                            <img src={`/images/${manga.display_cover}`} alt={manga.display_title} />
                        ) : (
                            <div className="no-cover">No Cover</div>
                        )}
                        <div className={`status-badge detail-status bg-${manga.serialization_status}`}>
                            {manga.serialization_status}
                        </div>
                    </div>

                    {manga.rating && (
                        <div className="card p-4 mt-6">
                            <h3 className="text-sm font-bold text-muted mb-4 text-center">{t('detail.rating_profile', 'RATING PROFILE')}</h3>
                            <RadarChart rating={manga.rating} />
                        </div>
                    )}
                </div>

                <div className="detail-main">
                    <h1 className="text-3xl font-bold mb-2">{manga.display_title}</h1>

                    <div className="original-titles text-muted mb-6 flex gap-3 text-sm">
                        {manga.titles.map(t => (
                            <span key={t.id} className="lang-tag">[{t.language_code.toUpperCase()}] {t.title}</span>
                        ))}
                        {manga.publication_year && <span>• {manga.publication_year}</span>}
                    </div>

                    <div className="meta-grid mb-8">
                        <div className="meta-item">
                            <span className="meta-label">{t('detail.authors_label')}</span>
                            <div className="meta-value flex gap-2">
                                {manga.authors?.length > 0 ? manga.authors.map(a => (
                                    <Link key={a.id} to={`/author/${a.id}`} className="author-link">
                                        {a.name}
                                    </Link>
                                )) : 'Unknown'}
                            </div>
                        </div>

                        <div className="meta-item">
                            <span className="meta-label">{t('detail.progress_label')}</span>
                            <div className="meta-value flex flex-col justify-center gap-2">
                                <div className="flex items-center gap-2">
                                    <BookOpen size={16} className="text-primary" />
                                    <span>{manga.reading_progress || 0} {manga.latest_chapter ? `/ ${manga.latest_chapter}` : ''}</span>
                                    {manga.latest_chapter && manga.latest_chapter > 0 ? (
                                        <span className="text-sm font-bold text-primary ml-auto">{progressPercentage}%</span>
                                    ) : null}
                                </div>
                                {manga.latest_chapter && manga.latest_chapter > 0 && (
                                    <div className="progress-bar-bg mt-1">
                                        <div
                                            className="progress-bar-fill"
                                            style={{ width: `${progressPercentage}%` }}
                                        ></div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {(manga.preset_tags?.length > 0 || manga.custom_tags?.length > 0) && (
                        <div className="tags-section mb-8">
                            <h3 className="section-title">{t('detail.tags_label')}</h3>
                            <div className="tags-list">
                                {manga.preset_tags?.map(tObj => (
                                    <span key={`p-${tObj.id}`} className="tag preset-tag">
                                        {i18n.language.startsWith('zh') ? tObj.display_name_zh : tObj.display_name_en}
                                    </span>
                                ))}
                                {manga.custom_tags?.map(tObj => (
                                    <span key={`c-${tObj.id}`} className="tag custom-tag">{tObj.name}</span>
                                ))}
                            </div>
                        </div>
                    )}

                    {manga.personal_notes && (
                        <div className="notes-section mb-8">
                            <h3 className="section-title">{t('detail.personal_notes_label')}</h3>
                            <div className="notes-content card p-4 text-secondary">
                                {manga.personal_notes}
                            </div>
                        </div>
                    )}

                    {manga.external_links?.length > 0 && (
                        <div className="links-section">
                            <h3 className="section-title">{t('detail.external_links_label')}</h3>
                            <div className="links-list flex gap-3">
                                {manga.external_links.map(link => (
                                    <a
                                        key={link.id}
                                        href={link.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="external-link btn btn-ghost card"
                                    >
                                        {link.label} <ExternalLink size={14} />
                                    </a>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
