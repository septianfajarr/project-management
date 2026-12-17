import { useEffect, useState } from 'react';

type AuthPhoto = {
    src: string;
    width: number;
    height: number;
};

type AuthPhotoSlideshowProps = {
    photos: AuthPhoto[];
};

const INTERVAL_MS = 35000;

export default function AuthPhotoSlideshow({ photos }: AuthPhotoSlideshowProps) {
    const [activeIndex, setActiveIndex] = useState(0);
    const [reduceMotion, setReduceMotion] = useState(false);

    useEffect(() => {
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setReduceMotion(query.matches);

        update();
        query.addEventListener('change', update);

        return () => query.removeEventListener('change', update);
    }, []);

    useEffect(() => {
        if (reduceMotion || photos.length < 2) {
            return;
        }

        const interval = window.setInterval(() => {
            if (!document.hidden) {
                setActiveIndex((current) => (current + 1) % photos.length);
            }
        }, INTERVAL_MS);

        return () => window.clearInterval(interval);
    }, [photos.length, reduceMotion]);

    return (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            {photos.map((photo, index) => (
                <img
                    key={photo.src}
                    src={photo.src}
                    alt=""
                    width={photo.width}
                    height={photo.height}
                    loading={index === 0 ? 'eager' : 'lazy'}
                    fetchPriority={index === 0 ? 'high' : 'auto'}
                    className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 ease-out ${
                        index === activeIndex ? 'opacity-100' : 'opacity-0'
                    }`}
                />
            ))}
        </div>
    );
}
