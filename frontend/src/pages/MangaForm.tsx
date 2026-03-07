import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { fetchManga, createManga, updateManga, fetchPresetTags, searchAuthors, uploadCover } from '../api/client';
import type { Manga, PresetTag } from '../types/manga';
import { BookPlus, Save, ArrowLeft, Plus, X } from 'lucide-react';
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
    const { t } = useTranslation();

    const [loading, setLoading] = useState(isEdit);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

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

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSaving(true);
            setError(null);
            let result;
            // Strip empty titles
            const payload = {
                ...formData,
                titles: formData.titles?.filter(t => t.title.trim() !== '') || []
            };

            if (isEdit) {
                result = await updateManga(id, payload);
            } else {
                result = await createManga(payload);
            }
            navigate(`/manga/${result.id}`);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'Save failed');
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
                    {isEdit ? 'Edit Manga' : t('nav.add_manga')}
                </h1>
            </div>

            {error && <div className="error-banner mb-6 p-4 rounded bg-red-900/20 text-red-500 border border-red-900/50">{error}</div>}

            <form onSubmit={handleSubmit} className="manga-form">

                {/* Core Info Section */}
                <section className="form-section card">
                    <h2 className="section-header">Core Information</h2>
                    <div className="form-grid">
                        <div className="form-group">
                            <label>Original Language</label>
                            <select name="original_language" value={formData.original_language} onChange={handleChange} className="input">
                                <option value="ja">Japanese (ja)</option>
                                <option value="ko">Korean (ko)</option>
                                <option value="zh">Chinese (zh)</option>
                                <option value="en">English (en)</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Default Display Language</label>
                            <select name="display_language" value={formData.display_language} onChange={handleChange} className="input">
                                <option value="zh">Chinese</option>
                                <option value="en">English</option>
                                <option value="ja">Japanese</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Publication Year</label>
                            <input type="number" name="publication_year" value={formData.publication_year || ''} onChange={handleChange} className="input" min="1950" max="2030" />
                        </div>
                        <div className="form-group">
                            <label>Status</label>
                            <select name="serialization_status" value={formData.serialization_status} onChange={handleChange} className="input">
                                <option value="ongoing">Ongoing</option>
                                <option value="completed">Completed</option>
                                <option value="hiatus">Hiatus</option>
                                <option value="cancelled">Cancelled</option>
                            </select>
                        </div>
                    </div>
                </section>

                {/* Titles Section */}
                <section className="form-section card">
                    <div className="flex justify-between items-center mb-4 border-bottom pb-4">
                        <h2 className="text-lg font-bold">Titles</h2>
                        <button type="button" onClick={addTitleRow} className="btn btn-ghost text-sm">
                            <Plus size={16} /> Add Title
                        </button>
                    </div>

                    <div className="titles-list flex-col gap-3">
                        {formData.titles?.map((title, i) => (
                            <div key={i} className="flex gap-3 items-center">
                                <input
                                    type="text"
                                    className="input w-32"
                                    placeholder="Lang (zh)"
                                    value={title.language_code}
                                    onChange={(e) => updateTitle(i, 'language_code', e.target.value)}
                                />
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
                        <h2 className="section-header">Covers</h2>
                        <div className="flex gap-4 items-center">
                            <input
                                type="file"
                                accept="image/*"
                                className="input"
                                onChange={async (e) => {
                                    if (e.target.files && e.target.files[0]) {
                                        try {
                                            setSaving(true);
                                            await uploadCover(id, formData.original_language || 'ja', e.target.files[0]);
                                            // reload
                                            const data = await fetchManga(id);
                                            setFormData(data);
                                        } catch (err: unknown) {
                                            setError(err instanceof Error ? err.message : 'Upload failed');
                                        } finally {
                                            setSaving(false);
                                            e.target.value = ''; // reset
                                        }
                                    }
                                }}
                            />
                            <span className="text-muted text-sm">Upload cover for {formData.original_language}</span>
                        </div>
                    </section>
                )}

                {/* Authors Section */}
                <section className="form-section card">
                    <h2 className="section-header">Authors</h2>
                    <div className="flex gap-4 items-start">
                        <div className="flex-col gap-2 relative flex-1">
                            <input
                                type="text"
                                className="input"
                                placeholder="Search authors..."
                                value={authorSearchText}
                                onChange={e => setAuthorSearchText(e.target.value)}
                            />
                            {authorResults.length > 0 && (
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
                            {(!formData.authors || formData.authors.length === 0) && <span className="text-muted text-sm">No authors selected</span>}
                        </div>
                    </div>
                </section>

                {/* Tags Section */}
                <section className="form-section card">
                    <h2 className="section-header">Tags</h2>
                    <div className="tags-grid">
                        {presetCategories.map(cat => (
                            <div key={cat.id} className="mb-4">
                                <h3 className="text-sm font-bold text-muted mb-2 uppercase">{cat.name}</h3>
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
                                                {tag.display_name_en}
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Personal Tracking */}
                <section className="form-section card">
                    <h2 className="section-header">Tracking</h2>
                    <div className="form-grid">
                        <div className="form-group">
                            <label>Reading Progress (Chapters)</label>
                            <input type="number" name="reading_progress" value={formData.reading_progress || 0} onChange={handleChange} className="input" min="0" />
                        </div>
                        <div className="form-group">
                            <label>Latest Released Chapter</label>
                            <input type="number" name="latest_chapter" value={formData.latest_chapter || 0} onChange={handleChange} className="input" min="0" />
                        </div>
                        <div className="form-group col-span-2">
                            <label>Personal Notes</label>
                            <textarea name="personal_notes" value={formData.personal_notes || ''} onChange={handleChange} className="input min-h-[100px]" placeholder="Add your notes here..."></textarea>
                        </div>
                    </div>
                </section>

                <div className="form-actions flex justify-end gap-3 mt-6">
                    <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost">Cancel</button>
                    <button type="submit" disabled={saving} className="btn btn-primary">
                        <Save size={18} /> {saving ? 'Saving...' : 'Save Manga'}
                    </button>
                </div>

            </form>
        </div>
    );
}
