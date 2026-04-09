import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchMangaList, startUpdateCheck, getUpdateStatus } from '../api/client';
import type { Manga } from '../types/manga';
import { MangaCard } from '../components/MangaCard';
import { Filter, X, ArrowDownUp, RefreshCw } from 'lucide-react';
import { fetchCustomTags } from '../api/client';
import type { CustomTag } from '../types/manga';
import { useSearch } from '../contexts/SearchContext';
import './Home.css';

export function Home() {
    const { t } = useTranslation();
    const [data, setData] = useState<Manga[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(false);
    const [sortBy, setSortBy] = useState('created_at');
    const [isReversed, setIsReversed] = useState(false);
    const { search, setSearch } = useSearch();
    const [allTags, setAllTags] = useState<CustomTag[]>([]);
    const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());

    // Update check state
    const [updateChecking, setUpdateChecking] = useState(false);
    const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
    const [updatedCount, setUpdatedCount] = useState<number>(0);
    const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        const loadTags = async () => {
            try {
                const tags = await fetchCustomTags();
                setAllTags(tags);
            } catch (err) {
                console.error('Failed to load tags:', err);
            }
        };
        loadTags();
    }, []);

    // Fetch update status on mount
    useEffect(() => {
        const loadStatus = async () => {
            try {
                const status = await getUpdateStatus();
                setUpdateChecking(status.checking);
                setLastCheckedAt(status.last_checked_at);
                setUpdatedCount(status.updated_count);
                // If already running (e.g. user refreshed during check), start polling
                if (status.checking) {
                    startPolling();
                }
            } catch (err) {
                console.error('Failed to load update status:', err);
            }
        };
        loadStatus();
        return () => stopPolling();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const stopPolling = useCallback(() => {
        if (pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
        }
    }, []);

    const startPolling = useCallback(() => {
        stopPolling();
        pollRef.current = setInterval(async () => {
            try {
                const status = await getUpdateStatus();
                setUpdateChecking(status.checking);
                setLastCheckedAt(status.last_checked_at);
                setUpdatedCount(status.updated_count);
                if (!status.checking) {
                    stopPolling();
                    // Reload manga list to get updated has_remote_update flags
                    loadManga(1);
                }
            } catch (err) {
                console.error('Poll error:', err);
            }
        }, 3000);
    }, [stopPolling]);

    const handleStartCheck = async () => {
        try {
            const res = await startUpdateCheck();
            if (res.status === 'already_running') {
                // Already running, just start polling
                setUpdateChecking(true);
                startPolling();
                return;
            }
            setUpdateChecking(true);
            startPolling();
        } catch (err) {
            console.error('Failed to start update check:', err);
        }
    };

    const loadManga = async (pageNum = 1) => {
        try {
            if (pageNum === 1) setLoading(true);
            setError(null);
            const res = await fetchMangaList({
                sort_by: sortBy,
                search: search,
                tag_names: Array.from(selectedTags),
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
        setIsReversed(false);
        const timer = setTimeout(() => {
            loadManga(1);
        }, 300); // Simple debounce
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sortBy, search, selectedTags]);

    const handleLoadMore = () => {
        const nextPage = page + 1;
        setPage(nextPage);
        loadManga(nextPage);
    };

    // Dynamic tag counts: recompute based on current filtered data when filters are active
    const displayTags = useMemo(() => {
        if (selectedTags.size === 0) return allTags;
        // When filters are active, count tags from currently displayed data
        const countMap = new Map<string, number>();
        data.forEach(manga => manga.tags?.forEach(tag => {
            countMap.set(tag.name, (countMap.get(tag.name) || 0) + 1);
        }));
        return allTags
            .map(t => ({ ...t, usage_count: countMap.get(t.name) || 0 }))
            .sort((a, b) => (b.usage_count ?? 0) - (a.usage_count ?? 0) || a.name.localeCompare(b.name));
    }, [allTags, selectedTags, data]);

    // Count how many manga in current data have has_remote_update
    const dynamicUpdatedCount = useMemo(() => {
        if (selectedTags.size === 0) return updatedCount; // use backend count
        return data.filter(m => m.has_remote_update).length;
    }, [data, selectedTags, updatedCount]);

    // Format last checked time for tooltip
    const lastCheckedTooltip = lastCheckedAt
        ? `上次检查: ${new Date(lastCheckedAt).toLocaleString()}`
        : '尚未检查过';

    return (
        <div className="home-page animate-fade-in">
            <div className="page-header flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold">{t('nav.library')}</h1>

                <div className="header-actions flex items-center gap-3">
                    <button
                        className={`check-update-btn ${updateChecking ? 'checking' : ''}`}
                        onClick={handleStartCheck}
                        disabled={updateChecking}
                        title={lastCheckedTooltip}
                    >
                        <RefreshCw size={16} className={updateChecking ? 'spin' : ''} />
                        {updateChecking ? '检查中...' : '检查更新'}
                    </button>

                    <select
                        className="input sort-select"
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                    >
                        <option value="created_at">{t('sort.created_at')}</option>
                        <option value="updated_at">{t('sort.updated_at')}</option>
                        <option value="reading_progress">{t('sort.reading_progress', 'Reading Progress')}</option>
                    </select>

                    <button 
                        className={`btn btn-ghost px-2 ${isReversed ? 'text-primary' : 'text-muted'}`} 
                        onClick={() => setIsReversed(!isReversed)}
                        title="Toggle Sort Order"
                    >
                        <ArrowDownUp size={18} />
                    </button>
                </div>
            </div>

            <div className="tag-filter-container">
                <div className="tag-filter-bar">
                    {/* Virtual "No Tags" Pill */}
                    <button
                        className={`tag-pill-filter special ${selectedTags.has('__no_tags__') ? 'active' : ''}`}
                        onClick={() => {
                            const newSet = new Set(selectedTags);
                            if (newSet.has('__no_tags__')) newSet.delete('__no_tags__');
                            else newSet.add('__no_tags__');
                            setSelectedTags(newSet);
                        }}
                    >
                        <Filter size={12} className="special-icon" />
                        {t('filter.no_tags', 'No Tags')}
                    </button>

                    {/* Virtual "Has Updates" Pill */}
                    <button
                        className={`tag-pill-filter update-tag ${selectedTags.has('__has_updates__') ? 'active' : ''}`}
                        onClick={() => {
                            const newSet = new Set(selectedTags);
                            if (newSet.has('__has_updates__')) newSet.delete('__has_updates__');
                            else newSet.add('__has_updates__');
                            setSelectedTags(newSet);
                        }}
                    >
                        <RefreshCw size={12} />
                        有更新
                        <span className="tag-count">{dynamicUpdatedCount > 0 ? dynamicUpdatedCount : '?'}</span>
                    </button>

                    {displayTags.map(tag => (
                        <button
                            key={tag.id}
                            className={`tag-pill-filter ${selectedTags.has(tag.name) ? 'active' : ''}`}
                            onClick={() => {
                                const newSet = new Set(selectedTags);
                                if (newSet.has(tag.name)) newSet.delete(tag.name);
                                else newSet.add(tag.name);
                                setSelectedTags(newSet);
                            }}
                        >
                            {tag.name}
                            {(tag.usage_count ?? 0) > 0 && <span className="tag-count">{tag.usage_count}</span>}
                        </button>
                    ))}
                    {(selectedTags.size > 0 || search) && (
                        <button
                            className="clear-filters-btn"
                            onClick={() => {
                                setSelectedTags(new Set());
                                setSearch('');
                            }}
                        >
                            <X size={14} />
                            {t('filter.clear_all', 'Clear All')}
                        </button>
                    )}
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
                        {(isReversed ? [...data].reverse() : data).map((manga) => (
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
