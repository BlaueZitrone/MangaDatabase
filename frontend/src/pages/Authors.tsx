import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { fetchAuthors } from '../api/client';
import type { Author } from '../types/author';
import { Users, Plus } from 'lucide-react';
import { AuthorCard } from '../components/AuthorCard';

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
            <div className="page-header flex justify-between items-center mb-8">
                <div>
                    <h1 className="text-3xl font-bold font-display flex items-center gap-3">
                        <Users size={32} className="text-primary" />
                        {t('nav.authors')}
                    </h1>
                    <p className="text-text-muted text-sm mt-1">Manage creators and contributors of your library</p>
                </div>
                <button onClick={() => navigate('/author/add')} className="btn btn-primary flex items-center gap-2 px-6 shadow-lg shadow-primary/20">
                    <Plus size={18} /> {t('common.add_author')}
                </button>
            </div>

            {error && (
                <div className="p-4 mb-6 rounded-xl bg-danger/10 text-danger border border-danger/20 animate-shake">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="manga-grid">
                    {[...Array(12)].map((_, i) => (
                        <div key={i} className="author-card-skeleton animate-pulse bg-card/50 rounded-2xl aspect-[2/3]"></div>
                    ))}
                </div>
            ) : authors.length === 0 ? (
                <div className="p-20 text-center text-muted bg-card/30 rounded-3xl border border-dashed border-light">
                    <Users size={48} className="mx-auto mb-4 opacity-20" />
                    <p className="text-lg font-medium">{t('author.no_works', { defaultValue: 'No authors found' })}</p>
                    <button onClick={() => navigate('/author/add')} className="mt-4 text-primary hover:underline">Add your first author</button>
                </div>
            ) : (
                <div className="manga-grid">
                    {authors.map(author => (
                        <AuthorCard key={author.id} author={author} />
                    ))}
                </div>
            )}
        </div>
    );
}
