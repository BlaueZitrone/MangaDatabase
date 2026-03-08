import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { fetchAuthors } from '../api/client';
import type { Author } from '../types/manga';
import { Users, User, Plus } from 'lucide-react';

export function Authors() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [authors, setAuthors] = useState<Author[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                const res = await fetchAuthors();
                setAuthors(res as Author[]);
            } catch (err: unknown) {
                setError(err instanceof Error ? err.message : 'Failed to load authors');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    return (
        <div className="home-page animate-fade-in">
            <div className="page-header flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold flex items-center gap-2">
                    <Users className="text-primary" />
                    {t('nav.authors')}
                </h1>
                <button onClick={() => navigate('/author/add')} className="btn btn-primary flex items-center gap-2">
                    <Plus size={16} /> {t('common.add_author', 'Add Author')}
                </button>
            </div>

            {error && (
                <div className="p-4 mb-6 rounded bg-red-900/20 text-red-500 border border-red-900/50">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="p-12 text-center text-muted">Loading authors...</div>
            ) : authors.length === 0 ? (
                <div className="p-12 text-center text-muted bg-card rounded-lg border border-light">
                    {t('author.no_works', { defaultValue: 'No authors found' })}
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-6">
                    {authors.map(author => (
                        <div
                            key={author.id}
                            className="card flex flex-col items-center justify-center p-6 cursor-pointer hover:bg-card-hover transition-colors"
                            onClick={() => navigate(`/author/${author.id}`)}
                        >
                            <div className="w-20 h-20 rounded-full bg-border-light mb-4 overflow-hidden flex items-center justify-center border-2 border-primary/20">
                                {author.avatar_path ? (
                                    <img
                                        src={`/api/images/${author.avatar_path}`}
                                        alt={author.name}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <User size={32} className="text-muted" />
                                )}
                            </div>
                            <h3 className="font-bold text-center truncate w-full">{author.name}</h3>
                            {author.nationality && (
                                <span className="text-xs text-muted mt-1">{author.nationality}</span>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
