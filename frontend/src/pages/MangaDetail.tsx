import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { fetchManga, incrementMangaProgress, deleteManga, fetchXiangxiangChapters, updateManga } from '../api/client';
import type { Manga, XiangxiangChapter } from '../types/manga';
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


    const [xiangChapters, setXiangChapters] = useState<XiangxiangChapter[]>([]);
    const [newChapterIds, setNewChapterIds] = useState<string[]>([]);
    const [xiangLoading, setXiangLoading] = useState(false);
    const hasXiangxiang = manga?.external_links?.some(l => l.label === '香香');

    const saveXiangxiangSync = async (syncId: string, syncTitle: string, progress: number, total: number, chaptersPayload: XiangxiangChapter[], createdAtOverride?: Date, lastFetchedAt?: string) => {
        if (!manga) return;
        try {
             const payload = {
                original_language: manga.original_language,
                display_language: manga.display_language,
                latest_chapter: total,
                reading_progress: progress,
                personal_notes: manga.personal_notes,
                created_at: createdAtOverride || manga.created_at,
                sync_chapter_id: syncId,
                sync_chapter_title: syncTitle,
                sync_chapters_payload: JSON.stringify(chaptersPayload),
                sync_last_fetched_at: lastFetchedAt || new Date().toISOString(),
                titles: manga.titles,
                author_ids: manga.authors?.map(a => ({ author_id: a.id, role: a.role })) || [],
                tag_names: manga.tags?.map(t => t.name) || [],
                external_links: manga.external_links || []
            };
            const updated = await updateManga(manga.id, payload);
            setManga(updated);
        } catch(e) {
            alert('Failed to sync manga with Xiangxiang selection.');
        }
    };

    const handleFetchXiangxiang = async () => {
        if (!manga) return;
        try {
            setXiangLoading(true);
            const rawChapters = await fetchXiangxiangChapters(manga.id);
            const safeChapters = Array.isArray(rawChapters) ? rawChapters : [];
            setXiangChapters(safeChapters);
            
            if (safeChapters.length > 0) {
                // Find earliest create_time to override added date
                const earliestDateStr = safeChapters.reduce((min, c) => c.create_time < min ? c.create_time : min, safeChapters[0].create_time);
                // Xiangxiang uses "YYYY-MM-DD HH:mm:ss" typically, JS Date parses perfectly if we replace space with T
                const earliestDate = new Date(earliestDateStr.replace(' ', 'T'));
                
                // Identify completely new chapters vs previous max time
                if (manga.sync_last_fetched_at) {
                    const lastFetch = new Date(manga.sync_last_fetched_at).getTime();
                    const newIds = safeChapters.filter(c => new Date(c.create_time.replace(' ', 'T')).getTime() > lastFetch).map(c => String(c.id));
                    setNewChapterIds(newIds);
                    if (newIds.length > 0) {
                        alert(`发现 ${newIds.length} 话全新章节更新啦！`);
                    }
                }

                const nowFetchedAt = new Date().toISOString();
                
                if (manga.sync_chapter_id) {
                    const foundIndex = safeChapters.findIndex(c => String(c.id) === String(manga.sync_chapter_id));
                    if (foundIndex === -1) {
                        alert(`Your previously tracked chapter [${manga.sync_chapter_title}] is missing from the newest list. Please re-select your latest read chapter.`);
                    } else {
                        const newLength = safeChapters.length;
                        const newProgress = foundIndex + 1;
                        if (newLength < (manga.latest_chapter || 0)) {
                            if (window.confirm(`The latest list has fewer chapters (${newLength}) than before (${manga.latest_chapter}). Save and overwrite anyway?`)) {
                                saveXiangxiangSync(manga.sync_chapter_id, manga.sync_chapter_title || '', newProgress, newLength, safeChapters, earliestDate, nowFetchedAt);
                            }
                        } else {
                            saveXiangxiangSync(manga.sync_chapter_id, manga.sync_chapter_title || '', newProgress, newLength, safeChapters, earliestDate, nowFetchedAt);
                        }
                    }
                } else {
                    // Update only dates and persistence
                    saveXiangxiangSync('', '', 0, safeChapters.length, safeChapters, earliestDate, nowFetchedAt);
                }
            }
        } catch (err: any) {
            console.error(err);
            alert(err.message || 'Failed to fetch from Xiangxiang');
        } finally {
            setXiangLoading(false);
        }
    };

    const handleSelectXiangChapter = (e: React.ChangeEvent<HTMLSelectElement>) => {
        if (!e.target.value || !manga) return;
        const selectedId = e.target.value;
        const idx = xiangChapters.findIndex(c => String(c.id) === selectedId);
        if (idx === -1) return;
        const c = xiangChapters[idx];
        saveXiangxiangSync(String(c.id), c.title, idx + 1, xiangChapters.length, xiangChapters);
    };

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
                if (data.sync_chapters_payload) {
                    try {
                        const parsed = JSON.parse(data.sync_chapters_payload);
                        if (Array.isArray(parsed)) {
                            setXiangChapters(parsed);
                        }
                    } catch(e) {
                        console.error('Failed to parse sync chapters payload', e);
                    }
                }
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
        if (!manga) return;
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
                    </div>


                </div>

                <div className="detail-main">
                    <h1 className="text-3xl font-bold mb-2">{manga.display_title}</h1>

                    <div className="original-titles text-muted mb-6 flex gap-3 text-sm">
                        {manga.titles.map(t => (
                            <span key={t.id} className="lang-tag">[{getLanguageLabel(t.language_code)}] {t.title}</span>
                        ))}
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
                                                className={`font-bold cursor-pointer hover:text-primary transition-colors`}
                                                onClick={handleIncrementChapter}
                                                title="Click to +1 latest chapter"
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
                            </div>
                        </div>
                    </div>

                    
                    {/* Xiangxiang Panel */}
                    {hasXiangxiang && (
                        <div className="xiangxiang-section mb-8 card p-4 border border-primary/20 bg-primary/5">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="section-title mb-0 flex items-center gap-2">
                                    <BookOpen size={18} className="text-primary"/> 
                                    获取香香漫画目录
                                </h3>
                                <button 
                                    onClick={handleFetchXiangxiang} 
                                    className="btn btn-primary btn-sm"
                                    disabled={xiangLoading}
                                >
                                    {xiangLoading ? '获取中...' : '抓取列表'}
                                </button>
                            </div>

                            {xiangChapters.length > 0 && (
                                <div className="mt-4">
                                    <div className="flex items-center gap-3 mb-4">
                                        <label className="text-sm font-bold" style={{ whiteSpace: 'nowrap' }}>已读最新话:</label>
                                        <select 
                                            className="input p-1" 
                                            value={manga.sync_chapter_id || ''} 
                                            onChange={handleSelectXiangChapter}
                                        >
                                            <option value="">-- 请选择您最近读完的一话 --</option>
                                            {[...xiangChapters].reverse().map(c => (
                                                <option key={c.id} value={c.id}>{c.title} ({c.create_time})</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="flex flex-wrap gap-2 max-h-[300px] overflow-y-auto p-4 border rounded border-border-hover dark:border-background" style={{scrollbarWidth: 'thin'}}>
                                        {xiangChapters.map((c, idx) => {
                                            const isRead = manga.sync_chapter_id && manga.reading_progress && (idx + 1) <= manga.reading_progress;
                                            const isNew = newChapterIds.includes(String(c.id));
                                            return (
                                                <a 
                                                    key={c.id} 
                                                    href={`https://boylove.cc/home/book/capter/id/${c.id}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className={`chapter-capsule border ${
                                                        isNew ? 'bg-accent text-accent-foreground border-accent shadow-[0_0_8px_rgba(255,165,0,0.6)]' :
                                                        isRead ? 'bg-primary text-primary-foreground border-primary' : 
                                                        'bg-background hover:bg-muted border-border-hover'
                                                    }`}
                                                    title={`发布于 ${c.create_time}`}
                                                >
                                                    {c.title}{isNew ? ' \u2728' : ''}
                                                </a>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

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
