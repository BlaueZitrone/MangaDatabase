import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchAuthor, createAuthor, updateAuthor } from '../api/client';
import { Save, AlertCircle, Plus, Trash2, ArrowLeft, User, Globe, Link as LinkIcon, Calendar } from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { PlatformInput } from '../components/PlatformInput';
import type { Author } from '../types/author';
import './AuthorForm.css';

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
        born_date: '',
        died_date: '',
    });

    // Temporary state for mapping object dictionary to array for editing UI
    const [socialLinksArr, setSocialLinksArr] = useState<{ platform: string, url: string }[]>([]);

    useEffect(() => {
        if (isEdit && id) {
            setLoading(true);
            fetchAuthor(id)
                .then(data => {
                    const authorData = data as Author;
                    setFormData({
                        ...authorData,
                        born_date: authorData.born_date || '',
                        died_date: authorData.died_date || '',
                    });
                    const sl = authorData.social_links || {};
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
        return <div className="p-12 text-center text-muted">{t('common.loading')}</div>;
    }

    return (
        <div className="author-form-container animate-fade-in pb-12">
            <div className="author-form-header">
                <button
                    onClick={() => navigate(-1)}
                    className="btn btn-ghost"
                    title={t('common.back', 'Back')}
                    style={{ padding: '0.5rem', borderRadius: '50%' }}
                >
                    <ArrowLeft size={24} />
                </button>
                <div>
                    <h1>
                        {isEdit ? t('form.edit_manga', 'Edit Author').replace('Manga', 'Author') : t('form.add_manga', 'Add Author').replace('Manga', 'Author')}
                    </h1>
                    <p className="text-muted text-sm mt-1">
                        {isEdit ? 'Update author details and biographical information' : 'Create a new author entry in the database'}
                    </p>
                </div>
            </div>

            {error && (
                <div className="error-banner animate-shake">
                    <AlertCircle size={20} />
                    <p className="font-medium text-sm">{error}</p>
                </div>
            )}

            <form onSubmit={handleSubmit} style={{ paddingBottom: '80px' }}>
                {/* Basic Info */}
                <section className="form-section card overflow-visible">
                    <div className="form-section-header">
                        <div className="form-section-icon">
                            <User size={18} />
                        </div>
                        <h2 className="text-xl font-bold">{t('form.basic_info', 'Basic Information')}</h2>
                    </div>
                    
                    <div className="form-grid-2-col">
                        <div className="form-field form-col-span-2">
                            <label className="form-label">
                                {t('form.author_name', 'Primary Name')} <span className="text-danger">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                className="input"
                                style={{ fontSize: '1.125rem', padding: '0.75rem 1rem' }}
                                value={formData.name || ''}
                                onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))}
                                placeholder="e.g. Eiichiro Oda"
                            />
                        </div>

                        <div className="form-field">
                            <label className="form-label">
                                <Calendar size={14} className="text-primary" />
                                {t('detail.born_date', 'Birth Date')}
                            </label>
                            <input
                                type="date"
                                className="input"
                                value={formData.born_date || ''}
                                onChange={(e) => setFormData(p => ({ ...p, born_date: e.target.value }))}
                            />
                        </div>

                        <div className="form-field">
                            <label className="form-label">
                                <Calendar size={14} className="text-danger" />
                                {t('detail.died_date', 'Death Date')}
                            </label>
                            <input
                                type="date"
                                className="input"
                                value={formData.died_date || ''}
                                onChange={(e) => setFormData(p => ({ ...p, died_date: e.target.value }))}
                            />
                        </div>

                    </div>
                </section>



                {/* Multilingual Names */}
                <section className="form-section card">
                    <div className="form-section-header" style={{ justifyContent: 'space-between' }}>
                        <div className="flex items-center gap-3">
                            <div className="form-section-icon">
                                <Globe size={18} />
                            </div>
                            <h2 className="text-xl font-bold">{t('form.multilingual_names', 'Translated Names')}</h2>
                        </div>
                        <button type="button" onClick={addNameRow} className="btn btn-secondary" style={{ padding: '0.25rem 0.75rem' }}>
                            <Plus size={16} /> {t('common.add', 'Add')}
                        </button>
                    </div>

                    <div className="flex flex-col gap-3">
                        {formData.names?.map((n, idx) => (
                            <div key={idx} className="dynamic-row">
                                <div className="dynamic-row-select">
                                    <LanguageSelect
                                        className="input"
                                        value={n.language_code}
                                        onChange={(val) => updateNameRow(idx, 'language_code', val)}
                                        required
                                    />
                                </div>
                                <div className="dynamic-row-input">
                                    <input
                                        type="text"
                                        required
                                        className="input"
                                        placeholder="Name in this language"
                                        value={n.name}
                                        onChange={(e) => updateNameRow(idx, 'name', e.target.value)}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => removeNameRow(idx)}
                                    className="remove-btn cursor-pointer"
                                    title={t('common.remove')}
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        ))}
                        {(!formData.names || formData.names.length === 0) && (
                            <div className="empty-list-placeholder">
                                <p style={{ fontSize: '0.875rem', fontStyle: 'italic', marginBottom: '0.5rem' }}>No multilingual names defined.</p>
                                <button type="button" onClick={addNameRow} className="btn btn-ghost" style={{ color: 'var(--primary)' }}>Click to add one</button>
                            </div>
                        )}
                    </div>
                </section>

                {/* Social Links */}
                <section className="form-section card overflow-visible">
                    <div className="form-section-header" style={{ justifyContent: 'space-between' }}>
                        <div className="flex items-center gap-3">
                            <div className="form-section-icon">
                                <LinkIcon size={18} />
                            </div>
                            <h2 className="text-xl font-bold">{t('form.social_links', 'Social Presence')}</h2>
                        </div>
                        <button type="button" onClick={addSocialRow} className="btn btn-secondary" style={{ padding: '0.25rem 0.75rem' }}>
                            <Plus size={16} /> {t('common.add', 'Add')}
                        </button>
                    </div>

                    <div className="flex flex-col gap-3">
                        {socialLinksArr.map((sl, idx) => (
                            <div key={idx} className="dynamic-row">
                                <div className="dynamic-row-select">
                                    <PlatformInput
                                        className="input"
                                        placeholder="Platform (e.g. Pixiv)"
                                        value={sl.platform}
                                        sourceType="social"
                                        onChange={(val) => updateSocialRow(idx, 'platform', val)}
                                        required
                                    />
                                </div>
                                <div className="dynamic-row-input">
                                    <input
                                        type="url"
                                        required
                                        className="input"
                                        placeholder="URL"
                                        value={sl.url}
                                        onChange={(e) => updateSocialRow(idx, 'url', e.target.value)}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => removeSocialRow(idx)}
                                    className="remove-btn flex justify-center items-center cursor-pointer"
                                    title={t('common.remove')}
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        ))}
                        {socialLinksArr.length === 0 && (
                            <div className="empty-list-placeholder">
                                <p style={{ fontSize: '0.875rem', fontStyle: 'italic' }}>No social links added yet.</p>
                            </div>
                        )}
                    </div>
                </section>

                <div className="form-footer">
                    <button
                        type="button"
                        onClick={() => navigate(-1)}
                        className="btn btn-ghost"
                    >
                        {t('common.cancel')}
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="btn btn-primary shadow-md flex items-center gap-2 font-bold"
                    >
                        {saving ? (
                            <div className="spinner"></div>
                        ) : (
                            <Save size={18} />
                        )}
                        {saving ? t('common.loading') : t('common.save')}
                    </button>
                </div>
            </form>
        </div>
    );
}
