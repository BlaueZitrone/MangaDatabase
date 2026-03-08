import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchAuthor, createAuthor, updateAuthor } from '../api/client';
import { Save, AlertCircle, Plus, Trash2, ArrowLeft } from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import type { Author } from '../types/manga';

export function AuthorForm() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { id } = useParams<{ id: string }>();
    const isEdit = Boolean(id);

    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [formData, setFormData] = useState<Partial<Author>>({
        name: '',
        names: [],
        social_links: {},
        aliases: [],
    });

    // Temporary state for mapping object dictionary to array for editing UI
    const [socialLinksArr, setSocialLinksArr] = useState<{ platform: string, url: string }[]>([]);

    useEffect(() => {
        if (isEdit && id) {
            setLoading(true);
            fetchAuthor(id)
                .then(data => {
                    setFormData(data as Author);
                    const sl = (data as Author).social_links || {};
                    setSocialLinksArr(Object.entries(sl).map(([k, v]) => ({ platform: k, url: v })));
                })
                .catch(err => setError(err.message))
                .finally(() => setLoading(false));
        }
    }, [id, isEdit]);

    useEffect(() => {
        if (error) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, [error]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSaving(true);
            setError(null);

            // Reconstruct social links to Dictionary
            const slMap: Record<string, string> = {};
            socialLinksArr.forEach(link => {
                if (link.platform.trim() && link.url.trim()) {
                    slMap[link.platform.trim()] = link.url.trim();
                }
            });

            const payload: Record<string, unknown> = {
                ...formData,
                names: formData.names?.filter(n => n.name.trim() !== '') || [],
                social_links: slMap
            };

            let result;
            if (isEdit && id) {
                result = await updateAuthor(id, payload);
            } else {
                result = await createAuthor(payload);
            }
            navigate(`/author/${(result as Author).id}`);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : t('form.save_failed'));
        } finally {
            setSaving(false);
        }
    };

    const addNameRow = () => {
        setFormData(prev => ({
            ...prev,
            names: [...(prev.names || []), { id: 0, author_id: 0, language_code: '', name: '' }]
        }));
    };

    const updateNameRow = (index: number, field: string, value: string) => {
        setFormData(prev => {
            const newNames = [...(prev.names || [])];
            newNames[index] = { ...newNames[index], [field]: value };
            return { ...prev, names: newNames };
        });
    };

    const removeNameRow = (index: number) => {
        setFormData(prev => ({
            ...prev,
            names: (prev.names || []).filter((_, i) => i !== index)
        }));
    };

    const addSocialRow = () => {
        setSocialLinksArr(prev => [...prev, { platform: '', url: '' }]);
    };

    const updateSocialRow = (index: number, field: 'platform' | 'url', value: string) => {
        setSocialLinksArr(prev => {
            const arr = [...prev];
            arr[index][field] = value;
            return arr;
        });
    };

    const removeSocialRow = (index: number) => {
        setSocialLinksArr(prev => prev.filter((_, i) => i !== index));
    };

    if (loading) {
        return <div className="p-8 text-center text-text-muted">{t('common.loading')}</div>;
    }

    return (
        <div className="max-w-4xl mx-auto p-4 lg:p-8">
            <div className="flex items-center gap-4 mb-8">
                <button
                    onClick={() => navigate(-1)}
                    className="p-2 hover:bg-light rounded text-text-muted transition-colors"
                    title={t('common.back', 'Back')}
                >
                    <ArrowLeft size={24} />
                </button>
                <h1 className="text-3xl font-bold font-display">
                    {isEdit ? t('form.edit_manga', 'Edit Author').replace('Manga', 'Author') : t('form.add_manga', 'Add Author').replace('Manga', 'Author')}
                </h1>
            </div>

            {error && (
                <div className="bg-red-500/10 border border-red-500 text-red-500 p-4 rounded-lg mb-8 flex items-center gap-3">
                    <AlertCircle />
                    <p>{error}</p>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-8">
                {/* Basic Info */}
                <div className="card space-y-6">
                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-text-muted">
                            Primary Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            className="input w-full"
                            value={formData.name || ''}
                            onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                            placeholder="Primary recognizable name"
                        />
                    </div>
                </div>

                {/* Multilingual Names */}
                <div className="card space-y-4">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold">Multilingual Translated Names</h2>
                        <button type="button" onClick={addNameRow} className="btn btn-secondary flex items-center gap-2">
                            <Plus size={16} /> Add Name
                        </button>
                    </div>
                    {formData.names?.map((n, idx) => (
                        <div key={idx} className="flex gap-4 items-start">
                            <div className="w-1/4">
                                <LanguageSelect
                                    className="input w-full"
                                    placeholder="Lang (e.g. en, zh, ja)"
                                    value={n.language_code}
                                    onChange={(val) => updateNameRow(idx, 'language_code', val)}
                                    required
                                />
                            </div>
                            <div className="flex-1">
                                <input
                                    type="text"
                                    required
                                    className="input w-full"
                                    placeholder="Translated Name"
                                    value={n.name}
                                    onChange={(e) => updateNameRow(idx, 'name', e.target.value)}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => removeNameRow(idx)}
                                className="p-3 text-red-500 hover:bg-red-500/10 rounded transition-colors"
                            >
                                <Trash2 size={20} />
                            </button>
                        </div>
                    ))}
                    {(!formData.names || formData.names.length === 0) && (
                        <p className="text-text-muted text-sm text-center py-4">No extra names configured.</p>
                    )}
                </div>

                {/* Social Links */}
                <div className="card space-y-4">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold">Social Links</h2>
                        <button type="button" onClick={addSocialRow} className="btn btn-secondary flex items-center gap-2">
                            <Plus size={16} /> Add Link
                        </button>
                    </div>
                    {socialLinksArr.map((sl, idx) => (
                        <div key={idx} className="flex gap-4 items-start">
                            <div className="w-1/3">
                                <input
                                    type="text"
                                    required
                                    className="input w-full"
                                    placeholder="Platform (e.g. Twitter, Pixiv)"
                                    value={sl.platform}
                                    onChange={(e) => updateSocialRow(idx, 'platform', e.target.value)}
                                />
                            </div>
                            <div className="flex-1">
                                <input
                                    type="url"
                                    required
                                    className="input w-full"
                                    placeholder="URL"
                                    value={sl.url}
                                    onChange={(e) => updateSocialRow(idx, 'url', e.target.value)}
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => removeSocialRow(idx)}
                                className="p-3 text-red-500 hover:bg-red-500/10 rounded transition-colors"
                            >
                                <Trash2 size={20} />
                            </button>
                        </div>
                    ))}
                </div>

                <div className="flex justify-end gap-4 pt-4 border-t border-light mt-8">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="btn btn-secondary"
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="btn btn-primary flex items-center gap-2"
                    >
                        <Save size={20} />
                        {saving ? t('common.loading') : t('common.save')}
                    </button>
                </div>
            </form>
        </div>
    );
}
