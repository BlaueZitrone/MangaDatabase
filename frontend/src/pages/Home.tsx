import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchMangaList } from '../api/client';
import type { Manga } from '../types/manga';
import { MangaCard } from '../components/MangaCard';
import { Filter } from 'lucide-react';
import './Home.css';

export function Home() {
    const { t } = useTranslation();
    const [data, setData] = useState<Manga[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);

    // Filters state (placeholder for full filter panel)
    const [statusFilter, setStatusFilter] = useState('');
    const [sortBy, setSortBy] = useState('created_at');

    const loadManga = async (pageNum = 1) => {
        try {
            if (pageNum === 1) setLoading(true);
            setError(null);
            const res = await fetchMangaList({
                status: statusFilter,
                sort_by: sortBy,
                page: pageNum,
                page_size: 500,
            });
            if (pageNum === 1) {
                setData(res.data || []);
            } else {
                setData(prev => [...prev, ...(res.data || [])]);
            }
            setHasMore(res.page < res.total_pages);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setPage(1);
        loadManga(1);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [statusFilter, sortBy]);

    const handleLoadMore = () => {
        const nextPage = page + 1;
        setPage(nextPage);
        loadManga(nextPage);
    };

    return (
        <div className="home-page animate-fade-in">
            <div className="page-header flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold">{t('nav.library')}</h1>

                <div className="header-actions flex items-center gap-3">
                    <select
                        className="input sort-select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="">{t('filter.all_statuses')}</option>
                        <option value="ongoing">{t('status.ongoing')}</option>
                        <option value="completed">{t('status.completed')}</option>
                        <option value="hiatus">{t('status.hiatus')}</option>
                    </select>

                    <select
                        className="input sort-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                    >
                        <option value="created_at">{t('sort.created_at')}</option>
                        <option value="status_updated_at">{t('sort.status_updated_at', 'Last Read Date')}</option>
                        <option value="updated_at">{t('sort.updated_at')}</option>
                        <option value="publication_year">{t('sort.publication_year')}</option>
                        <option value="overall_enjoyment">{t('sort.overall_enjoyment')}</option>
                    </select>

                    <button className="btn btn-ghost filter-btn">
                        <Filter size={18} />
                        <span className="hidden-sm">{t('filter.filters')}</span>
                    </button>
                </div>
            </div>

            {error && (
                <div className="error-banner mb-6 p-4 rounded bg-red-900/20 text-red-500 border border-red-900/50">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="loading-state flex items-center justify-center p-12 text-muted">
                    {t('common.loading')}
                </div>
            ) : data.length === 0 ? (
                <div className="empty-state flex flex-col items-center justify-center p-12 text-muted border border-dashed border-light rounded-lg">
                    <p>No manga found. Start by adding some!</p>
                </div>
            ) : (
                <>
                    <div className="manga-grid">
                        {data.map((manga) => (
                            <MangaCard key={manga.id} manga={manga} />
                        ))}
                    </div>
                    {hasMore && (
                        <div className="flex justify-center mt-8 mb-4">
                            <button onClick={handleLoadMore} disabled={loading} className="btn btn-secondary px-8">
                                {loading ? t('common.loading', 'Loading...') : 'Load More'}
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
