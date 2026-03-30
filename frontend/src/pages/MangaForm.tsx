import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { fetchManga, createManga, updateManga, searchAuthors, uploadCover, uploadCoverFromUrl, createAuthor, fetchCustomTags } from '../api/client';
import type { Manga, CustomTag } from '../types/manga';
import { BookPlus, Save, ArrowLeft, Plus, X } from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { PlatformInput } from '../components/PlatformInput';
import { getLanguageLabel } from '../utils/languages';
import './MangaForm.css';

export function MangaForm() {
    const { id } = useParams<{ id: string }>();
    const isEdit = !!id;
    const navigate = useNavigate();
    const { t } = useTranslation();

    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [coverUrl, setCoverUrl] = useState('');

    // Pending cover uploads - staged locally, uploaded on Save
    interface PendingCover {
        type: 'file' | 'url';
        languageCode: string;
        file?: File;
        url?: string;
        previewUrl: string;
    }
    const [pendingCovers, setPendingCovers] = useState<PendingCover[]>([]);

    // Helper to format Date for datetime-local input (YYYY-MM-DDTHH:mm in local time)
    const toLocalISO = (date: Date | string | undefined | null) => {
        if (!date) return '';
        const d = new Date(date);
        if (isNaN(d.getTime())) return '';
        const pad = (n: number) => n.toString().padStart(2, '0');
        // We use local values to ensure the input shows what the user expects in their timezone
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    const [formData, setFormData] = useState<Partial<Manga>>({
        original_language: 'ja',
        display_language: 'zh',
        serialization_status: 'ongoing',
        titles: [{ manga_id: 0, id: 0, language_code: 'ja', title: '' }],
        authors: [],
        tags: [],
        external_links: [],
    });

    const [authorSearchText, setAuthorSearchText] = useState('');
    const [searchingAuthors, setSearchingAuthors] = useState(false);
    const [customTagInput, setCustomTagInput] = useState('');
    const [authorResults, setAuthorResults] = useState<{ id: number, name: string }[]>([]);
    const [tagLibrary, setTagLibrary] = useState<CustomTag[]>([]);
    const [tagSuggestions, setTagSuggestions] = useState<CustomTag[]>([]);

    useEffect(() => {
        if (isEdit) {
            setLoading(true);
            fetchManga(id)
                .then(data => {
                    // Pre-format UTC date from backend to local ISO for the input
                    if (data.created_at) {
                        data.created_at = toLocalISO(data.created_at);
                    }
                    setFormData(data);
                })
                .catch(err => setError(err.message))
                .finally(() => setLoading(false));
        }
        
        // Fetch tag library
        fetchCustomTags().then(setTagLibrary).catch(console.error);
    }, [id, isEdit]);

    // Author debounced search
    useEffect(() => {
        if (!authorSearchText.trim()) {
            setAuthorResults([]);
            return;
        }
        const timer = setTimeout(() => {
            setSearchingAuthors(true);
            searchAuthors(authorSearchText)
                .then(res => {
                    const results = (res as { id: number, name: string }[] | null) || [];
                    console.log('Author Search Results:', results);
                    setAuthorResults(results);
                })
                .catch(err => {
                    console.error('Author Search Error:', err);
                    setAuthorResults([]);
                })
                .finally(() => setSearchingAuthors(false));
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

    const handleAuthorKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();

        const query = authorSearchText.trim();
        if (!query) return;

        // Check if already in current selection
        if (formData.authors?.some(a => a.name.toLowerCase() === query.toLowerCase())) {
            setAuthorSearchText('');
            setAuthorResults([]);
            return;
        }

        // Check for exact match in results
        const exactMatch = authorResults.find(a => a.name.toLowerCase() === query.toLowerCase());
        if (exactMatch) {
            setFormData(prev => ({
                ...prev,
                authors: [...(prev.authors || []), { id: exactMatch.id, name: exactMatch.name, role: 'Author' }]
            }));
            setAuthorSearchText('');
            setAuthorResults([]);
            return;
        }

        // Auto-create new author
        try {
            setSaving(true);
            const newAuthor = await createAuthor({ name: query }) as { id: number, name: string };
            setFormData(prev => ({
                ...prev,
                authors: [...(prev.authors || []), { id: newAuthor.id, name: newAuthor.name, role: 'Author' }]
            }));
            setAuthorSearchText('');
            setAuthorResults([]);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Failed to auto-create author');
        } finally {
            setSaving(false);
        }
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

    const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement> | React.MouseEvent<HTMLButtonElement> | string) => {
        if (typeof e !== 'string') {
            if ('key' in e && e.key !== 'Enter') return;
            e.preventDefault();
        }

        const tagName = (typeof e === 'string' ? e : customTagInput).trim();
        if (!tagName) return;

        // check if exists
        const exists = formData.tags?.some(t => t.name.toLowerCase() === tagName.toLowerCase());
        if (!exists) {
            setFormData(prev => ({
                ...prev,
                tags: [...(prev.tags || []), { id: Date.now(), name: tagName, created_at: '' }]
            }));
        }
        setCustomTagInput('');
        setTagSuggestions([]);
    };

    const handleRemoveTag = (tagToRemove: string) => {
        setFormData(prev => ({
            ...prev,
            tags: (prev.tags || []).filter(t => t.name !== tagToRemove)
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
                tag_names: formData.tags?.map(t => t.name) || [],
                external_links: formData.external_links?.filter(l => l.url.trim() !== '') || []
            };

            // Parse created_at if edited - convert back to UTC ISO for storage
            if (formData.created_at) {
                const dateObj = new Date(formData.created_at);
                if (!isNaN(dateObj.getTime())) {
                    payload.created_at = dateObj.toISOString();
                }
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

            // Upload any pending covers now that the manga is saved
            const targetId = result.id;
            for (const cover of pendingCovers) {
                try {
                    if (cover.type === 'file' && cover.file) {
                        await uploadCover(targetId, cover.languageCode, cover.file);
                    } else if (cover.type === 'url' && cover.url) {
                        await uploadCoverFromUrl(targetId, cover.languageCode, cover.url);
                    }
                } catch (coverErr) {
                    console.error('Failed to upload pending cover:', coverErr);
                }
            }
            // Clean up preview URLs
            pendingCovers.forEach(c => {
                if (c.type === 'file' && c.previewUrl) URL.revokeObjectURL(c.previewUrl);
            });
            setPendingCovers([]);

            navigate(`/manga/${targetId}`);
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
                                value={formData.created_at || ''}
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
                                        placeholder={`语言 (${getLanguageLabel(formData.display_language || 'zh')})`}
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
                                    onChange={(e) => {
                                        if (e.target.files && e.target.files[0]) {
                                            const file = e.target.files[0];
                                            const previewUrl = URL.createObjectURL(file);
                                            setPendingCovers(prev => [...prev, {
                                                type: 'file',
                                                languageCode: formData.original_language || 'ja',
                                                file,
                                                previewUrl,
                                            }]);
                                            e.target.value = ''; // reset input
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
                                    onClick={() => {
                                        setPendingCovers(prev => [...prev, {
                                            type: 'url',
                                            languageCode: formData.original_language || 'ja',
                                            url: coverUrl,
                                            previewUrl: coverUrl,
                                        }]);
                                        setCoverUrl('');
                                    }}
                                >
                                    暂存 URL
                                </button>
                            </div>

                            {/* Pending cover previews */}
                            {pendingCovers.length > 0 && (
                                <div className="mt-2">
                                    <p className="text-xs text-warning font-bold mb-2">⏳ 待保存的封面 ({pendingCovers.length})</p>
                                    <div className="flex gap-3 flex-wrap">
                                        {pendingCovers.map((cover, idx) => (
                                            <div key={idx} className="relative group">
                                                <img
                                                    src={cover.previewUrl}
                                                    alt={`Pending cover ${idx + 1}`}
                                                    className="w-20 h-28 object-cover rounded border border-warning/50"
                                                />
                                                <button
                                                    type="button"
                                                    className="absolute -top-2 -right-2 w-5 h-5 bg-danger text-white rounded-full flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                                                    onClick={() => {
                                                        if (cover.type === 'file' && cover.previewUrl) URL.revokeObjectURL(cover.previewUrl);
                                                        setPendingCovers(prev => prev.filter((_, i) => i !== idx));
                                                    }}
                                                >
                                                    ✕
                                                </button>
                                                <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] text-center py-0.5 rounded-b">
                                                    {cover.languageCode} · {cover.type === 'file' ? '文件' : 'URL'}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </section>
                )}

                {/* Authors Section */}
                <section className="form-section card overflow-visible">
                    <h2 className="section-header">{t('form.authors')}</h2>
                    <div className="flex gap-4 items-start">
                        <div className="flex flex-col gap-2 relative flex-1">
                            <div className="relative w-full">
                                <input
                                    type="text"
                                    className="input w-full"
                                    placeholder={t('form.search_authors')}
                                    value={authorSearchText}
                                    onChange={e => setAuthorSearchText(e.target.value)}
                                    onKeyDown={handleAuthorKeyDown}
                                    autoComplete="off"
                                />
                                {authorSearchText.length > 0 && (
                                    <div className="autocomplete-results card shadow-2xl">
                                    {searchingAuthors && (
                                        <div className="p-3 text-muted text-xs italic flex items-center gap-2">
                                            <div className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
                                            {t('common.searching', 'Searching...')}
                                        </div>
                                    )}
                                    {!searchingAuthors && authorResults.map(a => (
                                        <div
                                            key={a.id}
                                            className="autocomplete-item"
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
                                    {!searchingAuthors && authorSearchText.length >= 2 && !authorResults.some(a => a.name.toLowerCase() === authorSearchText.toLowerCase()) && (
                                        <div
                                            className="autocomplete-item create-new"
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
                    </div>

                        <div className="flex flex-col gap-2 flex-1">
                            <div className="flex flex-wrap gap-2 items-center min-h-[44px] p-2 border border-light rounded bg-card/30">
                                {formData.authors?.map(a => (
                                    <span key={a.id} className="badge bg-primary text-white px-2 py-1 rounded-full flex items-center gap-1 text-xs font-bold animate-scale-in">
                                        {a.name}
                                        <button type="button" onClick={() => setFormData(prev => ({
                                            ...prev,
                                            authors: prev.authors?.filter(x => x.id !== a.id)
                                        }))} className="text-white hover:text-white/100 transition-opacity" style={{ opacity: 0.8 }}>
                                            <X size={12} />
                                        </button>
                                    </span>
                                ))}
                                {(!formData.authors || formData.authors.length === 0) && <span className="text-muted text-sm px-2">{t('form.no_authors_selected')}</span>}
                            </div>
                            {formData.authors && formData.authors.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setFormData(p => ({ ...p, authors: [] }))}
                                    className="text-xs text-danger hover:underline w-fit"
                                >
                                    {t('form.clear_all', 'Clear All')}
                                </button>
                            )}
                        </div>
                    </div>
                </section>

                {/* Tags Section */}
                <section className="form-section card">
                    <h2 className="section-header">{t('form.tags')}</h2>
                    <div className="flex gap-2 max-w-lg mb-4 relative">
                        <div className="flex-1 relative">
                            <input
                                type="text"
                                className="input w-full"
                                placeholder={t('form.search_tags_placeholder', 'Type a tag and press Enter...')}
                                value={customTagInput}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setCustomTagInput(val);
                                    if (val.trim()) {
                                        const filtered = tagLibrary.filter(t => 
                                            t.name.toLowerCase().includes(val.toLowerCase()) && 
                                            !formData.tags?.some(existing => existing.name.toLowerCase() === t.name.toLowerCase())
                                        );
                                        setTagSuggestions(filtered);
                                    } else {
                                        setTagSuggestions([]);
                                    }
                                }}
                                onKeyDown={handleAddTag}
                            />
                            {tagSuggestions.length > 0 && (
                                <div className="autocomplete-results card">
                                    {tagSuggestions.map(tag => (
                                        <div 
                                            key={tag.id} 
                                            className="autocomplete-item"
                                            onClick={() => handleAddTag(tag.name)}
                                        >
                                            {tag.name}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <button type="button" onClick={() => handleAddTag(customTagInput)} className="btn btn-primary px-4">
                            <Plus size={18} />
                        </button>
                    </div>
                    
                    <div className="tags-container-flexible">
                        <div className="flex flex-wrap gap-2 mb-2">
                            {formData.tags?.map(tag => (
                                <span key={tag.id} className="badge-pill-large">
                                    <span className="tag-text">{tag.name}</span>
                                    <button
                                        type="button"
                                        className="tag-remove-btn"
                                        onClick={() => handleRemoveTag(tag.name)}
                                        title={t('common.remove')}
                                    >
                                        <X size={14} />
                                    </button>
                                </span>
                            ))}
                            {(!formData.tags || formData.tags.length === 0) && (
                                <div className="text-muted text-sm italic py-4 w-full text-center">
                                    {t('form.no_tags_yet', 'No tags added yet')}
                                </div>
                            )}
                        </div>
                        {formData.tags && formData.tags.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setFormData(p => ({ ...p, tags: [] }))}
                                className="text-xs text-danger hover:underline"
                            >
                                {t('form.clear_all', 'Clear All')}
                            </button>
                        )}
                    </div>
                </section>

                {/* External Links Section */}
                <section className="form-section card overflow-visible">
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
                                    <PlatformInput
                                        className="input w-full"
                                        placeholder="Label (e.g. Bangumi)"
                                        value={link.label}
                                        sourceType="external"
                                        onChange={(val) => updateExternalLink(i, 'label', val)}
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
                    <button type="button" onClick={() => navigate(-1)} className="btn btn-secondary">{t('common.cancel')}</button>
                    <button type="submit" disabled={saving} className="btn btn-primary">
                        <Save size={18} /> {saving ? t('common.saving') : t('common.save')}
                    </button>
                </div>

            </form>
        </div>
    );
}
