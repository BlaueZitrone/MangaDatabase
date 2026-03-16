import { useNavigate } from 'react-router-dom';
import { User } from 'lucide-react';
import type { Author } from '../types/author';
import './AuthorCard.css';

interface AuthorCardProps {
    author: Author;
}

export function AuthorCard({ author }: AuthorCardProps) {
    const navigate = useNavigate();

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
                    <h3 className="font-bold text-lg group-hover:text-primary transition-colors truncate w-full">
                        {author.name}
                    </h3>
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
