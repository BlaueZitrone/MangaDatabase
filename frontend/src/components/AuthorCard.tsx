import { useNavigate } from 'react-router-dom';
import { User } from 'lucide-react';
import type { Author } from '../types/author';
import './AuthorCard.css';

interface AuthorCardProps {
    author: Author;
}

// Classic Twitter bird SVG icon
function TwitterBirdIcon({ disabled }: { disabled: boolean }) {
    return (
        <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="currentColor"
            style={{ opacity: disabled ? 0.25 : 1 }}
        >
            <path d="M23.643 4.937c-.835.37-1.732.62-2.675.733a4.67 4.67 0 0 0 2.048-2.578 9.3 9.3 0 0 1-2.958 1.13 4.66 4.66 0 0 0-7.938 4.25 13.229 13.229 0 0 1-9.602-4.868c-.4.69-.63 1.49-.63 2.342A4.66 4.66 0 0 0 3.96 9.824a4.647 4.647 0 0 1-2.11-.583v.06a4.66 4.66 0 0 0 3.737 4.568 4.692 4.692 0 0 1-2.104.08 4.661 4.661 0 0 0 4.352 3.234 9.348 9.348 0 0 1-5.786 1.995 9.5 9.5 0 0 1-1.112-.065 13.175 13.175 0 0 0 7.14 2.093c8.57 0 13.255-7.098 13.255-13.254 0-.2-.005-.402-.014-.602a9.47 9.47 0 0 0 2.323-2.41l.002-.003z" />
        </svg>
    );
}

export function AuthorCard({ author }: AuthorCardProps) {
    const navigate = useNavigate();

    // Find the "X" social link
    const xLink = author.social_links?.['X'] || author.social_links?.['x'] || null;
    const hasXLink = !!xLink;

    const handleXClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (hasXLink && xLink) {
            window.open(xLink, '_blank', 'noopener,noreferrer');
        }
    };

    return (
        <div 
            className="author-card card group cursor-pointer animate-fade-in"
            onClick={() => navigate(`/author/${author.id}`)}
        >
            <div className="author-card-avatar-container">
                {author.works && author.works.length > 0 ? (
                    <div className={`author-card-collage collage-${Math.min(author.works.length, 4)}`}>
                        {author.works.slice(0, 4).map((work, idx) => (
                            <img 
                                key={work.id} 
                                src={`/images/${work.display_cover}`} 
                                alt={work.display_title} 
                                className={`collage-img img-${idx}`} 
                            />
                        ))}
                    </div>
                ) : (
                    <div className="author-card-no-avatar">
                        <User size={48} className="opacity-20" />
                    </div>
                )}
                
                <div className="author-card-info p-4 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                        <h3 className="font-bold text-lg group-hover:text-primary transition-colors truncate">
                            {author.name}
                        </h3>
                        <button
                            className={`quick-link-btn ${hasXLink ? 'active' : 'disabled'}`}
                            onClick={handleXClick}
                            title={hasXLink ? '在 X 上查看' : '无 X 链接'}
                            type="button"
                        >
                            <TwitterBirdIcon disabled={!hasXLink} />
                        </button>
                    </div>
                    {author.works_count !== undefined && (
                        <div className="mt-2 inline-block px-2 py-0.5 bg-primary/20 backdrop-blur-md rounded text-[10px] font-bold text-primary border border-primary/20">
                            {author.works_count} {author.works_count === 1 ? 'Work' : 'Works'}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
