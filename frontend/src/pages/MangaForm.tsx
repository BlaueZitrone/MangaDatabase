import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { fetchManga, createManga, updateManga, fetchPresetTags, searchAuthors, uploadCover, uploadCoverFromUrl, createAuthor } from '../api/client';
import type { Manga, PresetTag } from '../types/manga';
import { BookPlus, Save, ArrowLeft, Plus, X } from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import './MangaForm.css';

interface PresetCategory {
    id: number;
    name: string;
    tags: PresetTag[];
}

export function MangaForm() {
    const { id } = useParams<{ id: string }>();
    const isEdit = !!id;
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();

    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [coverUrl, setCoverUrl] = useState('');

    const [formData, setFormData] = useState<Partial<Manga>>({
        original_language: 'ja',
        display_language: 'zh',
        serialization_status: 'ongoing',
        titles: [{ manga_id: 0, id: 0, language_code: 'ja', title: '' }],
        authors: [],
        preset_tags: [],
        custom_tags: [],
        external_links: [],
        rating: {
            id: 0, manga_id: 0, art_style: 0, story: 0, characters: 0,
            world_building: 0, emotional_impact: 0, overall_enjoyment: 0
        }
    });

    const [presetCategories, setPresetCategories] = useState<PresetCategory[]>([]);
    const [authorSearchText, setAuthorSearchText] = useState('');
    const [customTagInput, setCustomTagInput] = useState('');
    const [authorResults, setAuthorResults] = useState<{ id: number, name: string }[]>([]);

    useEffect(() => {
        // Load static data
        fetchPresetTags().then(res => setPresetCategories(res as PresetCategory[] || [])).catch(console.error);

        if (isEdit) {
            setLoading(true);
            fetchManga(id)
                .then(data => setFormData(data))
                .catch(err => setError(err.message))
                .finally(() => setLoading(false));
        }
    }, [id, isEdit]);

    // Author debounced search
    useEffect(() => {
        if (authorSearchText.length < 2) {
            setAuthorResults([]);
            return;
        }
        const timer = setTimeout(() => {
            searchAuthors(authorSearchText)
                .then(res => setAuthorResults(res as { id: number, name: string }[]))
                .catch(() => setAuthorResults([]));
        }, 300);
        return () => clearTimeout(timer);
    }, [authorSearchText]);

    useEffect(() => {
        if (error) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }, [error]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const target = e.target as HTMLInputElement;
        const { name, value, type } = target;
        const finalValue = type === 'number' ? (value === '' ? undefined : Number(value)) : value;
        setFormData(prev => ({ ...prev, [name]: finalValue }));
    };

    const addTitleRow = () => {
        setFormData(prev => ({
            ...prev,
            titles: [...(prev.titles || []), { id: 0, manga_id: 0, language_code: '', title: '' }]
        }));
    };

    const updateTitle = (index: number, field: string, value: string) => {
        setFormData(prev => {
            const newTitles = [...(prev.titles || [])];
            newTitles[index] = { ...newTitles[index], [field]: value };
            return { ...prev, titles: newTitles };
        });
    };

    const removeTitle = (index: number) => {
        setFormData(prev => ({
            ...prev,
            titles: (prev.titles || []).filter((_, i) => i !== index)
        }));
    };

    const addExternalLink = () => {
        setFormData(prev => ({
            ...prev,
            external_links: [...(prev.external_links || []), { id: 0, manga_id: 0, label: '', url: '' }]
        }));
    };

    const updateExternalLink = (index: number, field: string, value: string) => {
        setFormData(prev => {
            const newLinks = [...(prev.external_links || [])];
            newLinks[index] = { ...newLinks[index], [field]: value };
            return { ...prev, external_links: newLinks };
        });
    };

    const removeExternalLink = (index: number) => {
        setFormData(prev => ({
            ...prev,
            external_links: (prev.external_links || []).filter((_, i) => i !== index)
        }));
    };

    const handleAddCustomTag = (e: React.KeyboardEvent<HTMLInputElement> | React.MouseEvent<HTMLButtonElement>) => {
        if ('key' in e && e.key !== 'Enter') return;
        e.preventDefault();

        const tag = customTagInput.trim();
        if (!tag) return;

        // check if exists
        const exists = formData.custom_tags?.some(t => t.name.toLowerCase() === tag.toLowerCase());
        if (!exists) {
            setFormData(prev => ({
                ...prev,
                custom_tags: [...(prev.custom_tags || []), { id: Date.now(), name: tag, created_at: '' }]
            }));
        }
        setCustomTagInput('');
    };

    const handleRemoveCustomTag = (tagToRemove: string) => {
        setFormData(prev => ({
            ...prev,
            custom_tags: (prev.custom_tags || []).filter(t => t.name !== tagToRemove)
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSaving(true);
            setError(null);
            let result;
            // Strip empty titles
            const payload: Record<string, unknown> = {
                ...formData,
                titles: formData.titles?.filter(t => t.title.trim() !== '') || [],
                author_ids: formData.authors?.map(a => ({ author_id: a.id, role: a.role || 'Author' })) || [],
                preset_tag_ids: formData.preset_tags?.map(t => t.id) || [],
                custom_tag_names: formData.custom_tags?.map(t => t.name) || [],
                external_links: formData.external_links?.filter(l => l.url.trim() !== '') || []
            };

            // Parse created_at if edited
            if (formData.created_at) {
                payload.created_at = new Date(formData.created_at).toISOString();
            }

            console.log("Submitting Payload:", payload);

            // Clean default zero ratings if pristine
            if (payload.rating && Object.values(payload.rating as Record<string, unknown>).every(v => v === 0 || v === undefined)) {
                delete payload.rating;
            } else if (payload.rating && isEdit) {
                (payload.rating as Record<string, unknown>).manga_id = Number(id);
            }

            if (isEdit) {
                result = await updateManga(id, payload);
            } else {
                result = await createManga(payload);
            }
            navigate(`/manga/${result.id}`);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : t('form.save_failed'));
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="p-12 text-center text-muted">Loading...</div>;

    return (
        <div className="manga-form-container animate-fade-in">
            <div className="flex items-center gap-4 mb-8">
                <button onClick={() => navigate(-1)} className="btn btn-ghost px-0">
                    <ArrowLeft size={20} />
                </button>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                    <BookPlus className="text-primary" />
                    {isEdit ? t('form.edit_manga') : t('nav.add_manga')}
                </h1>
            </div>

            {error && <div className="error-banner mb-6 p-4 rounded bg-red-900/20 text-red-500 border border-red-900/50">{error}</div>}

            <form onSubmit={handleSubmit} className="manga-form">

                {/* Core Info Section */}
                <section className="form-section card">
                    <h2 className="section-header">{t('form.core_info')}</h2>
                    <div className="form-grid">
                        <div className="form-group">
                            <label>{t('form.original_language')}</label>
                            <LanguageSelect
                                value={formData.original_language || ''}
                                onChange={(val) => setFormData(p => ({ ...p, original_language: val }))}
                                className="input"
                            />
                        </div>
                        <div className="form-group">
                            <label>{t('form.display_language')}</label>
                            <LanguageSelect
                                value={formData.display_language || ''}
                                onChange={(val) => setFormData(p => ({ ...p, display_language: val }))}
                                className="input"
                            />
                        </div>
                        <div className="form-group">
                            <label>{t('form.publication_year')}</label>
                            <input type="number" name="publication_year" value={formData.publication_year || ''} onChange={handleChange} className="input" min="1950" max="2030" />
                        </div>
                        <div className="form-group">
                            <label>{t('form.status')}</label>
                            <select name="serialization_status" value={formData.serialization_status} onChange={handleChange} className="input">
                                <option value="ongoing">{t('status.ongoing')}</option>
                                <option value="completed">{t('status.completed')}</option>
                                <option value="hiatus">{t('status.hiatus')}</option>
                                <option value="cancelled">{t('status.cancelled')}</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>{t('form.added_date', 'Added Date')}</label>
                            <input
                                type="datetime-local"
                                name="created_at"
                                value={formData.created_at ? new Date(formData.created_at).toISOString().slice(0, 16) : ''}
                                onChange={(e) => setFormData(p => ({ ...p, created_at: e.target.value }))}
                                className="input"
                            />
                        </div>
                    </div>
                </section>

                {/* Titles Section */}
                <section className="form-section card">
                    <div className="flex justify-between items-center mb-4 border-bottom pb-4">
                        <h2 className="text-lg font-bold">{t('form.titles')}</h2>
                        <button type="button" onClick={addTitleRow} className="btn btn-ghost text-sm">
                            <Plus size={16} /> {t('form.add_title')}
                        </button>
                    </div>

                    <div className="titles-list flex-col gap-3">
                        {formData.titles?.map((title, i) => (
                            <div key={i} className="flex gap-3 items-center">
                                <div className="w-32">
                                    <LanguageSelect
                                        className="input w-full"
                                        placeholder="Lang (zh)"
                                        value={title.language_code}
                                        onChange={(val) => updateTitle(i, 'language_code', val)}
                                    />
                                </div>
                                <input
                                    type="text"
                                    className="input flex-1"
                                    placeholder="Title String..."
                                    value={title.title}
                                    onChange={(e) => updateTitle(i, 'title', e.target.value)}
                                    required={i === 0}
                                />
                                <button type="button" onClick={() => removeTitle(i)} className="btn btn-ghost text-danger p-2" disabled={formData.titles!.length === 1}>
                                    <X size={16} />
                                </button>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Covers Section */}
                {isEdit && (
                    <section className="form-section card">
                        <h2 className="section-header">{t('form.covers')}</h2>
                        <div className="flex flex-col gap-4">
                            <div className="flex gap-4 items-center">
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="input flex-1"
                                    onChange={async (e) => {
                                        if (e.target.files && e.target.files[0]) {
                                            try {
                                                setSaving(true);
                                                await uploadCover(id, formData.original_language || 'ja', e.target.files[0]);
                                                // reload
                                                const data = await fetchManga(id);
                                                setFormData(data);
                                            } catch (err: unknown) {
                                                setError(err instanceof Error ? err.message : t('form.upload_failed'));
                                            } finally {
                                                setSaving(false);
                                                e.target.value = ''; // reset
                                            }
                                        }
                                    }}
                                />
                                <span className="text-muted text-sm shrink-0 whitespace-nowrap">{t('form.upload_cover', { lang: formData.original_language })}</span>
                            </div>
                            <div className="flex gap-4 items-center">
                                <input
                                    type="url"
                                    placeholder="https://... image URL"
                                    className="input flex-1"
                                    value={coverUrl}
                                    onChange={e => setCoverUrl(e.target.value)}
                                />
                                <button
                                    type="button"
                                    className="btn btn-primary shrink-0 whitespace-nowrap"
                                    disabled={!coverUrl || saving}
                                    onClick={async () => {
                                        try {
                                            setSaving(true);
                                            await uploadCoverFromUrl(id, formData.original_language || 'ja', coverUrl);
                                            const data = await fetchManga(id);
                                            setFormData(data);
                                            setCoverUrl('');
                                        } catch (err: unknown) {
                                            setError(err instanceof Error ? err.message : 'URL Download Failed');
                                        } finally {
                                            setSaving(false);
                                        }
                                    }}
                                >
                                    Fetch URL
                                </button>
                            </div>
                        </div>
                    </section>
                )}

                {/* Authors Section */}
                <section className="form-section card">
                    <h2 className="section-header">{t('form.authors')}</h2>
                    <div className="flex gap-4 items-start">
                        <div className="flex-col gap-2 relative flex-1">
                            <input
                                type="text"
                                className="input"
                                placeholder={t('form.search_authors')}
                                value={authorSearchText}
                                onChange={e => setAuthorSearchText(e.target.value)}
                            />
                            {(authorResults.length > 0 || authorSearchText.length >= 2) && (
                                <div className="autocomplete-results card">
                                    {authorResults.map(a => (
                                        <div
                                            key={a.id}
                                            className="autocomplete-item p-2 hover:bg-card cursor-pointer border-bottom border-light"
                                            onClick={() => {
                                                setFormData(prev => ({
                                                    ...prev,
                                                    authors: [...(prev.authors || []), { id: a.id, name: a.name, role: 'Author' }]
                                                }));
                                                setAuthorSearchText('');
                                                setAuthorResults([]);
                                            }}
                                        >
                                            {a.name}
                                        </div>
                                    ))}
                                    {authorSearchText.length >= 2 && !authorResults.some(a => a.name.toLowerCase() === authorSearchText.toLowerCase()) && (
                                        <div
                                            className="autocomplete-item p-2 hover:bg-primary/10 text-primary cursor-pointer font-medium"
                                            onClick={async () => {
                                                try {
                                                    setSaving(true);
                                                    const newAuthor = await createAuthor({ name: authorSearchText }) as { id: number, name: string };
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        authors: [...(prev.authors || []), { id: newAuthor.id, name: newAuthor.name, role: 'Author' }]
                                                    }));
                                                    setAuthorSearchText('');
                                                    setAuthorResults([]);
                                                } catch (err: unknown) {
                                                    setError(err instanceof Error ? err.message : 'Failed to create author');
                                                } finally {
                                                    setSaving(false);
                                                }
                                            }}
                                        >
                                            <Plus size={16} className="inline mr-2" />
                                            Create "{authorSearchText}"
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-wrap gap-2 flex-1 items-center min-h-[40px] p-2 border border-light rounded">
                            {formData.authors?.map(a => (
                                <span key={a.id} className="badge bg-primary text-white p-1 rounded flex items-center gap-1">
                                    {a.name}
                                    <button type="button" onClick={() => setFormData(prev => ({
                                        ...prev,
                                        authors: prev.authors?.filter(x => x.id !== a.id)
                                    }))} className="text-white hover:text-danger">
                                        <X size={12} />
                                    </button>
                                </span>
                            ))}
                            {(!formData.authors || formData.authors.length === 0) && <span className="text-muted text-sm">{t('form.no_authors_selected')}</span>}
                        </div>
                    </div>
                </section>

                {/* Tags Section */}
                <section className="form-section card">
                    <h2 className="section-header">{t('form.tags')}</h2>
                    <div className="tags-grid">
                        {presetCategories.map(cat => (
                            <div key={cat.id} className="mb-4">
                                <h3 className="text-sm font-bold text-muted mb-2 uppercase">{t(`category.${cat.name}`)}</h3>
                                <div className="flex flex-wrap gap-2">
                                    {cat.tags?.map(tag => {
                                        const isSelected = formData.preset_tags?.some(pt => pt.id === tag.id);
                                        return (
                                            <label key={tag.id} className={`tag-label ${isSelected ? 'selected' : ''}`}>
                                                <input
                                                    type="checkbox"
                                                    className="hidden"
                                                    checked={isSelected}
                                                    onChange={(e) => {
                                                        setFormData(prev => {
                                                            const curr = prev.preset_tags || [];
                                                            return {
                                                                ...prev,
                                                                preset_tags: e.target.checked
                                                                    ? [...curr, tag]
                                                                    : curr.filter(t => t.id !== tag.id)
                                                            };
                                                        });
                                                    }}
                                                />
                                                {i18n.language.startsWith('zh') ? tag.display_name_zh : tag.display_name_en}
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="mt-6 border-t border-light pt-4">
                        <h3 className="text-sm font-bold text-muted mb-2 uppercase">{t('form.custom_tags', 'Custom Tags')}</h3>
                        <div className="flex gap-2 max-w-sm mb-3">
                            <input
                                type="text"
                                className="input flex-1"
                                placeholder={t('form.add_custom_tag_placeholder', 'Add a tag and press Enter')}
                                value={customTagInput}
                                onChange={(e) => setCustomTagInput(e.target.value)}
                                onKeyDown={handleAddCustomTag}
                            />
                            <button type="button" onClick={handleAddCustomTag} className="btn btn-secondary text-sm">
                                <Plus size={16} />
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {formData.custom_tags?.map(t => (
                                <span key={t.id} className="badge bg-panel text-primary border border-primary/20 p-1.5 rounded-full flex items-center gap-1.5">
                                    <span className="text-xs px-1">{t.name}</span>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveCustomTag(t.name)}
                                        className="text-muted hover:text-danger rounded-full bg-white/50 p-0.5"
                                    >
                                        <X size={12} />
                                    </button>
                                </span>
                            ))}
                            {(!formData.custom_tags || formData.custom_tags.length === 0) && (
                                <span className="text-muted text-sm">{t('form.no_custom_tags', 'No custom tags added.')}</span>
                            )}
                        </div>
                    </div>
                </section>

                {/* External Links Section */}
                <section className="form-section card">
                    <div className="flex justify-between items-center mb-4 border-bottom pb-4">
                        <h2 className="text-lg font-bold">{t('form.external_links', 'External Links')}</h2>
                        <button type="button" onClick={addExternalLink} className="btn btn-ghost text-sm">
                            <Plus size={16} /> {t('form.add_link', 'Add Link')}
                        </button>
                    </div>

                    <div className="flex-col gap-3">
                        {formData.external_links?.map((link, i) => (
                            <div key={i} className="flex gap-3 items-center mb-2">
                                <div className="w-1/3">
                                    <input
                                        type="text"
                                        className="input w-full"
                                        placeholder="Label (e.g. Bangumi)"
                                        value={link.label}
                                        onChange={(e) => updateExternalLink(i, 'label', e.target.value)}
                                    />
                                </div>
                                <input
                                    type="url"
                                    className="input flex-1"
                                    placeholder="https://"
                                    value={link.url}
                                    onChange={(e) => updateExternalLink(i, 'url', e.target.value)}
                                />
                                <button type="button" onClick={() => removeExternalLink(i)} className="btn btn-ghost text-danger p-2">
                                    <X size={16} />
                                </button>
                            </div>
                        ))}
                        {(!formData.external_links || formData.external_links.length === 0) && (
                            <div className="text-muted text-sm italic">{t('form.no_links', 'No external links added yet.')}</div>
                        )}
                    </div>
                </section>

                {/* Ratings Section */}
                <section className="form-section card">
                    <h2 className="section-header">{t('form.ratings')}</h2>
                    <div className="form-grid">
                        {['art_style', 'story', 'characters', 'world_building', 'emotional_impact', 'overall_enjoyment'].map((dim) => (
                            <div className="form-group flex justify-between items-center bg-panel p-2 rounded" key={dim}>
                                <label className="m-0 text-sm font-bold flex-1">{t(`form.${dim}`)}</label>
                                <input
                                    type="number"
                                    className="input w-20 text-center"
                                    min="0" max="10" step="1"
                                    value={formData.rating?.[dim as keyof typeof formData.rating] || 0}
                                    onChange={(e) => {
                                        const val = e.target.value === '' ? undefined : Number(e.target.value);
                                        setFormData(prev => ({
                                            ...prev,
                                            rating: {
                                                ...(prev.rating || { id: 0, manga_id: 0, art_style: 0, story: 0, characters: 0, world_building: 0, emotional_impact: 0, overall_enjoyment: 0 }),
                                                [dim]: val
                                            }
                                        }));
                                    }}
                                />
                            </div>
                        ))}
                    </div>
                </section>

                {/* Personal Tracking */}
                <section className="form-section card">
                    <h2 className="section-header">{t('form.tracking')}</h2>
                    <div className="form-grid">
                        <div className="form-group">
                            <label>{t('form.reading_progress')}</label>
                            <input type="number" name="reading_progress" value={formData.reading_progress ?? ''} onChange={handleChange} className="input" min="0" />
                        </div>
                        <div className="form-group">
                            <label>{t('form.latest_chapter')}</label>
                            <input type="number" name="latest_chapter" value={formData.latest_chapter ?? ''} onChange={handleChange} className="input" min="0" />
                        </div>
                        <div className="form-group col-span-2">
                            <label>{t('form.personal_notes')}</label>
                            <textarea name="personal_notes" value={formData.personal_notes || ''} onChange={handleChange} className="input min-h-[100px]" placeholder={t('form.notes_placeholder')}></textarea>
                        </div>
                    </div>
                </section>

                <div className="form-actions flex justify-end gap-3 mt-6">
                    <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost">{t('common.cancel')}</button>
                    <button type="submit" disabled={saving} className="btn btn-primary">
                        <Save size={18} /> {saving ? t('common.saving') : t('common.save')}
                    </button>
                </div>

            </form>
        </div>
    );
}
