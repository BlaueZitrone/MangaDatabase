import { useState, useRef, useEffect, forwardRef } from 'react';
import { fetchLanguages } from '../api/client';
import { getLanguageLabel } from '../utils/languages';

interface LanguageSelectProps {
    value: string;
    onChange: (val: string) => void;
    className?: string;
    placeholder?: string;
    required?: boolean;
}

export const LanguageSelect = forwardRef<HTMLInputElement, LanguageSelectProps>(({ value, onChange, className, placeholder, required }, ref) => {
    const [allLangs, setAllLangs] = useState<string[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        fetchLanguages().then(setAllLangs).catch(() => { });
    }, []);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const displayValue = isOpen ? value : getLanguageLabel(value);
    const filteredLangs = allLangs.filter(l => l.toLowerCase().includes(value.toLowerCase()));

    return (
        <div className="relative w-full" ref={containerRef}>
            <input
                ref={ref}
                type="text"
                value={displayValue}
                onChange={(e) => {
                    const newVal = e.target.value;
                    onChange(newVal);
                    setIsOpen(true);
                }}
                onFocus={() => setIsOpen(true)}
                className={className}
                placeholder={placeholder}
                required={required}
                maxLength={10}
            />
            {isOpen && (filteredLangs.length > 0) && (
                <div className="absolute z-10 w-full mt-1 bg-surface border border-light rounded-md shadow-lg max-h-48 overflow-auto text-text">
                    {filteredLangs.map(l => (
                        <div
                            key={l}
                            className="p-2 hover:bg-card cursor-pointer border-bottom border-light last:border-0"
                            onClick={() => {
                                onChange(l);
                                setIsOpen(false);
                            }}
                        >
                            <span className="font-bold">{getLanguageLabel(l)}</span> <span className="text-xs opacity-50 ml-1">({l})</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
});
LanguageSelect.displayName = 'LanguageSelect';
