import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { fetchAuthor, deleteAuthor } from '../api/client';
import type { Author } from '../types/author';
import { MangaCard } from '../components/MangaCard';
import { getLanguageLabel } from '../utils/languages';
import { ArrowLeft, Globe, Link as LinkIcon, Trash2, Cake, Skull } from 'lucide-react';
import './AuthorDetail.css';

export function AuthorDetail() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { t } = useTranslation();

    const [author, setAuthor] = useState<Author | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

    const calculateAge = (born?: string, died?: string) => {
        if (!born) return null;
        const birthDate = new Date(born);
        const endDate = died ? new Date(died) : new Date();
        
        let age = endDate.getFullYear() - birthDate.getFullYear();
        const m = endDate.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && endDate.getDate() < birthDate.getDate())) {
            age--;
        }
        return age;
    };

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

    const handleDelete = async () => {
        if (!author) return;
        if (!window.confirm(t('common.confirm_delete_author', 'Are you sure you want to delete this author? This will remove all their associations.'))) return;

        try {
            setDeleting(true);
            await deleteAuthor(author.id);
            navigate('/authors');
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to delete author');
        } finally {
            setDeleting(false);
        }
    };

    if (loading) return <div className="p-12 text-center text-muted">Loading...</div>;

    if (error || !author) {
        return (
            <div className="p-12 text-center">
                <div className="text-danger mb-4">{error || 'Author not found'}</div>
                <button onClick={() => navigate(-1)} className="btn btn-primary"><ArrowLeft size={16} /> {t('detail.back')}</button>
            </div>
        );
    }

    const age = calculateAge(author.born_date, author.died_date);

    return (
        <div className="author-detail animate-fade-in pb-8">
            <div className="mb-6 flex">
                <button onClick={() => navigate(-1)} className="btn btn-ghost px-0">
                    <ArrowLeft size={18} /> {t('detail.back')}
                </button>
            </div>

            <div className="author-header card p-6 mb-8">
                <div className="author-info">
                    <div className="flex justify-between items-start mb-6">
                        <div className="flex-1">
                            <h1 className="text-4xl font-bold mb-2">{author.name}</h1>
                            
                            {/* Names and Aliases */}
                            <div className="text-muted flex flex-col gap-2">
                                {author.names && author.names.length > 0 && (
                                    <div className="flex gap-2 flex-wrap">
                                        {author.names.map(n => (
                                            <span key={n.id} className="badge bg-light text-secondary text-xs px-2 py-1 rounded border border-light">
                                                <span className="opacity-70 mr-1">{getLanguageLabel(n.language_code)}</span>{n.name}
                                            </span>
                                        ))}
                                    </div>
                                )}
                                {author.aliases && author.aliases.length > 0 && (
                                    <div className="flex gap-2 flex-wrap text-sm">
                                        {author.aliases.map(alias => (
                                            <span key={alias} className="text-muted">• {alias}</span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <button
                                onClick={() => navigate(`/author/edit/${author.id}`)}
                                className="btn btn-secondary text-sm"
                            >
                                {t('common.edit_author')}
                            </button>
                            <button
                                onClick={handleDelete}
                                className="btn btn-danger text-sm"
                                disabled={deleting}
                            >
                                <Trash2 size={16} /> {deleting ? t('common.loading') : (t('common.delete') || 'Delete')}
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-8 items-center mb-8 pb-6 border-bottom">
                        {/* Dates Row */}
                        <div className="flex gap-6">
                            {author.born_date && (
                                <div className="meta-item">
                                    <span className="text-xs font-bold text-muted uppercase flex items-center gap-1 mb-1">
                                        <Cake size={12} className="text-primary" />
                                        {t('detail.born_date', 'Born')}
                                    </span>
                                    <p className="font-medium">{author.born_date}</p>
                                </div>
                            )}
                            {author.died_date && (
                                <div className="meta-item">
                                    <span className="text-xs font-bold text-muted uppercase flex items-center gap-1 mb-1">
                                        <Skull size={12} className="text-danger" />
                                        {t('detail.died_date', 'Died')}
                                    </span>
                                    <p className="font-medium">{author.died_date}</p>
                                </div>
                            )}
                            {age !== null && (
                                <div className="meta-item">
                                    <span className="text-xs font-bold text-muted uppercase flex items-center gap-1 mb-1">
                                        {t('detail.age', 'Age')}
                                    </span>
                                    <p className="text-primary font-bold text-lg leading-none">{age}</p>
                                </div>
                            )}
                        </div>

                        {/* Social Links Row */}
                        <div className="flex flex-wrap gap-2">
                            {author.website && (
                                <a href={author.website} target="_blank" rel="noreferrer" className="btn btn-secondary px-3 py-1 text-sm inline-flex gap-2 hover:bg-primary-alpha hover:border-primary transition-all">
                                    <Globe size={14} /> Official Website
                                </a>
                            )}

                            {author.social_links && Object.entries(author.social_links).map(([platform, url]) => (
                                <a key={platform} href={url as string} target="_blank" rel="noreferrer" className="btn btn-secondary px-3 py-1 text-sm capitalize inline-flex gap-2 hover:bg-primary-alpha hover:border-primary transition-all">
                                    <LinkIcon size={14} /> {platform}
                                </a>
                            ))}
                        </div>
                    </div>

                    {author.biography && (
                        <div className="biography">
                            <h3 className="text-sm font-bold uppercase text-muted mb-2">{t('detail.biography')}</h3>
                            <p className="text-secondary leading-relaxed max-w-3xl">{author.biography}</p>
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
