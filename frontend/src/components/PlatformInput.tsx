import { useState, useEffect, useRef } from 'react';
import { fetchPlatformNames } from '../api/client';
import '../pages/MangaForm.css'; // Reuse existing autocomplete styles

interface PlatformInputProps {
    value: string;
    onChange: (value: string) => void;
    sourceType?: 'social' | 'external' | 'all';
    placeholder?: string;
    required?: boolean;
    className?: string;
}

export function PlatformInput({ value, onChange, sourceType, placeholder, required, className }: PlatformInputProps) {
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [allPlatforms, setAllPlatforms] = useState<string[]>([]);
    const wrapperRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        fetchPlatformNames(sourceType).then(setAllPlatforms).catch(console.error);
    }, [sourceType]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        onChange(val);
        if (val.trim()) {
            const filtered = allPlatforms.filter(p => 
                p.toLowerCase().includes(val.toLowerCase())
            );
            setSuggestions(filtered);
            setIsOpen(true);
        } else {
            setSuggestions([]);
            setIsOpen(false);
        }
    };

    const handleSelect = (platform: string) => {
        onChange(platform);
        setIsOpen(false);
    };

    const handleFocus = () => {
        if (value.trim()) {
            const filtered = allPlatforms.filter(p => 
                p.toLowerCase().includes(value.toLowerCase())
            );
            setSuggestions(filtered);
            setIsOpen(true);
        } else if (allPlatforms.length > 0) {
            setSuggestions(allPlatforms); // Show all initial suggestions
            setIsOpen(true);
        }
    };

    return (
        <div className="relative w-full" ref={wrapperRef}>
            <input
                type="text"
                className={className || "input w-full"}
                placeholder={placeholder}
                value={value}
                onChange={handleChange}
                onFocus={handleFocus}
                required={required}
                autoComplete="off"
            />
            {isOpen && suggestions.length > 0 && (
                <div className="autocomplete-results card shadow-xl animate-fade-in translate-y-1">
                    {suggestions.map((s, i) => (
                        <div
                            key={i}
                            className="autocomplete-item py-2 px-3 hover:bg-primary-alpha cursor-pointer transition-colors"
                            onClick={() => handleSelect(s)}
                        >
                            {s}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
