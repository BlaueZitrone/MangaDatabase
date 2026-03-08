import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { fetchAuthor } from '../api/client';
import type { Author } from '../types/author';
import { MangaCard } from '../components/MangaCard';
import { ArrowLeft, User, Globe, Link as LinkIcon } from 'lucide-react';
import './AuthorDetail.css';

export function AuthorDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { t } = useTranslation();

    const [author, setAuthor] = useState<Author | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!id) return;
        const loadData = async () => {
            setLoading(true);
            try {
                const data = await fetchAuthor(id);
                setAuthor(data as Author);
            } catch (err: unknown) {
                setError(err instanceof Error ? err.message : 'Unknown error');
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [id]);

    if (loading) return <div className="p-12 text-center text-muted">Loading...</div>;

    if (error || !author) {
        return (
            <div className="p-12 text-center">
                <div className="text-danger mb-4">{error || 'Author not found'}</div>
                <button onClick={() => navigate(-1)} className="btn btn-primary"><ArrowLeft size={16} /> {t('detail.back')}</button>
            </div>
        );
    }

    return (
        <div className="author-detail animate-fade-in pb-8">
            <div className="mb-6 flex">
                <button onClick={() => navigate(-1)} className="btn btn-ghost px-0">
                    <ArrowLeft size={18} /> {t('detail.back')}
                </button>
            </div>

            <div className="author-header card p-6 mb-8 flex gap-6 items-start flex-col md:flex-row">
                <div className="author-avatar shrink-0 border border-light">
                    {author.avatar_path ? (
                        <img src={`/images/${author.avatar_path}`} alt={author.name} />
                    ) : (
                        <div className="no-avatar bg-panel flex items-center justify-center h-full w-full text-muted">
                            <User size={64} opacity={0.5} />
                        </div>
                    )}
                </div>

                <div className="author-info flex-1">
                    <div className="flex justify-between items-start mb-2">
                        <h1 className="text-3xl font-bold">{author.name}</h1>
                        <button onClick={() => navigate(`/author/edit/${author.id}`)} className="btn btn-secondary text-sm">
                            {t('common.edit', 'Edit Author')}
                        </button>
                    </div>

                    <div className="text-muted flex flex-col gap-1 mb-4">
                        {author.names && author.names.length > 0 && (
                            <div className="flex gap-2 flex-wrap">
                                {author.names.map(n => (
                                    <span key={n.id} className="badge bg-light text-secondary text-xs px-2 py-1 rounded">
                                        <span className="opacity-50 mr-1">{n.language_code.toUpperCase()}</span>{n.name}
                                    </span>
                                ))}
                            </div>
                        )}
                        {author.aliases && author.aliases.length > 0 && (
                            <div className="flex gap-2 flex-wrap text-sm mt-1">
                                {author.aliases.map(alias => (
                                    <span key={alias}>{alias}</span>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="meta-grid mb-6">
                        {author.nationality && (
                            <div className="meta-item">
                                <span className="text-xs font-bold text-muted uppercase">{t('detail.nationality')}</span>
                                <p>{author.nationality}</p>
                            </div>
                        )}
                        {author.born_date && (
                            <div className="meta-item">
                                <span className="text-xs font-bold text-muted uppercase">{t('detail.born')}</span>
                                <p>{author.born_date}</p>
                            </div>
                        )}
                        {author.died_date && (
                            <div className="meta-item">
                                <span className="text-xs font-bold text-muted uppercase">{t('detail.died')}</span>
                                <p>{author.died_date}</p>
                            </div>
                        )}
                    </div>

                    {author.website && (
                        <a href={author.website} target="_blank" rel="noreferrer" className="btn btn-ghost inline-flex gap-2 mb-2 card px-3 py-1 text-sm border-light">
                            <Globe size={14} /> Official Website
                        </a>
                    )}

                    {author.social_links && Object.entries(author.social_links).length > 0 && (
                        <div className="flex gap-2 mb-4">
                            {Object.entries(author.social_links).map(([platform, url]) => (
                                <a key={platform} href={url as string} target="_blank" rel="noreferrer" className="btn btn-ghost card px-3 py-1 text-sm border-light capitalize inline-flex gap-2">
                                    <LinkIcon size={14} /> {platform}
                                </a>
                            ))}
                        </div>
                    )}

                    {author.biography && (
                        <div className="biography mt-4">
                            <h3 className="text-sm font-bold uppercase text-muted mb-2">{t('detail.biography')}</h3>
                            <p className="text-secondary leading-relaxed">{author.biography}</p>
                        </div>
                    )}
                </div>
            </div>

            <div className="author-works">
                <h2 className="text-2xl font-bold mb-6 border-bottom pb-4">Published Works ({author.works?.length || 0})</h2>
                {author.works && author.works.length > 0 ? (
                    <div className="manga-grid">
                        {author.works.map(manga => (
                            <MangaCard key={manga.id} manga={manga} />
                        ))}
                    </div>
                ) : (
                    <div className="text-muted italic border border-dashed border-light p-12 text-center rounded-lg">
                        No works registered for this author.
                    </div>
                )}
            </div>
        </div>
    );
}
