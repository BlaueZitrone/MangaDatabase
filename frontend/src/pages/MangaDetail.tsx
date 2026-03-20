import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { fetchManga, incrementMangaProgress, deleteManga } from '../api/client';
import type { Manga } from '../types/manga';
import { getLanguageLabel } from '../utils/languages';

import { ArrowLeft, Edit, ExternalLink, BookOpen, Trash2 } from 'lucide-react';
import './MangaDetail.css';

export function MangaDetail() {
    const { id } = useParams<{ id: string }>();
    const { t } = useTranslation();
    const navigate = useNavigate();

    const [manga, setManga] = useState<Manga | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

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

    const handleIncrementRead = async () => {
        if (!manga) return;
        if (manga.latest_chapter && manga.reading_progress !== undefined && manga.reading_progress >= manga.latest_chapter) return;
        try {
            const updated = await incrementMangaProgress(manga.id, 'read');
            setManga(updated);
        } catch (err) {
            console.error('Failed to increment read progress', err);
        }
    };

    const handleIncrementChapter = async () => {
        if (!manga || manga.serialization_status !== 'ongoing') return;
        try {
            const updated = await incrementMangaProgress(manga.id, 'chapter');
            setManga(updated);
        } catch (err) {
            console.error('Failed to increment chapter', err);
        }
    };

    const handleDelete = async () => {
        if (!manga) return;
        if (!window.confirm(t('common.confirm_delete', 'Are you sure you want to delete this manga?'))) return;

        try {
            setDeleting(true);
            await deleteManga(manga.id);
            navigate('/');
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to delete manga');
        } finally {
            setDeleting(false);
        }
    };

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
                    <ArrowLeft size={18} /> {t('common.back')}
                </Link>
                <div className="flex gap-2">
                    <button
                        onClick={handleDelete}
                        className="btn btn-danger"
                        disabled={deleting}
                        title={t('common.delete', 'Delete')}
                    >
                        <Trash2 size={16} /> {deleting ? t('common.loading') : (t('common.delete') || 'Delete')}
                    </button>
                    <Link to={`/manga/edit/${manga.id}`} className="btn btn-primary">
                        <Edit size={16} /> {t('form.edit_manga')}
                    </Link>
                </div>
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


                </div>

                <div className="detail-main">
                    <h1 className="text-3xl font-bold mb-2">{manga.display_title}</h1>

                    <div className="original-titles text-muted mb-6 flex gap-3 text-sm">
                        {manga.titles.map(t => (
                            <span key={t.id} className="lang-tag">[{getLanguageLabel(t.language_code)}] {t.title}</span>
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
                                    <span
                                        className={`font-bold ${manga.latest_chapter && manga.reading_progress !== undefined && manga.reading_progress >= manga.latest_chapter ? '' : 'cursor-pointer hover:text-primary transition-colors'}`}
                                        onClick={handleIncrementRead}
                                        title="Click to +1 reading progress"
                                    >
                                        {manga.reading_progress || 0}
                                    </span>
                                    {manga.latest_chapter !== undefined && manga.latest_chapter !== null ? (
                                        <>
                                            <span className="text-muted">/</span>
                                            <span
                                                className={`font-bold ${manga.serialization_status === 'ongoing' ? 'cursor-pointer hover:text-primary transition-colors' : ''}`}
                                                onClick={handleIncrementChapter}
                                                title={manga.serialization_status === 'ongoing' ? "Click to +1 latest chapter" : ""}
                                            >
                                                {manga.latest_chapter}
                                            </span>
                                        </>
                                    ) : ''}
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

                        <div className="meta-item">
                            <span className="meta-label">{t('detail.tracking_dates', 'Tracking Dates')}</span>
                            <div className="meta-value text-sm flex flex-col gap-1 text-muted">
                                <div><span className="font-bold">Added:</span> {new Date(manga.created_at).toLocaleDateString()}</div>
                                {manga.status_updated_at && (
                                    <div><span className="font-bold">Last Read:</span> {new Date(manga.status_updated_at).toLocaleDateString()}</div>
                                )}
                            </div>
                        </div>
                    </div>

                    {manga.tags?.length > 0 && (
                        <div className="tags-section mb-8">
                            <h3 className="section-title">{t('detail.tags_label')}</h3>
                            <div className="tags-list">
                                {manga.tags?.map(tObj => (
                                    <span key={tObj.id} className="tag custom-tag">{tObj.name}</span>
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
