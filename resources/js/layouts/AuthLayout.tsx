import { usePage } from '@inertiajs/react';
import { type ReactNode } from 'react';
import AuthPhotoSlideshow from '../components/AuthPhotoSlideshow';
import FlashToaster from '../components/FlashToaster';
import TriscoLogo from '../components/TriscoLogo';

type SharedProps = {
    authPhotos: Array<{ src: string; width: number; height: number }>;
};

type AuthLayoutProps = {
    headline: string;
    description: string;
    asideNote?: string;
    children: ReactNode;
};

export default function AuthLayout({ headline, description, asideNote, children }: AuthLayoutProps) {
    const { authPhotos } = usePage<SharedProps>().props;

    return (
        <>
            <main className="min-h-dvh bg-slate-50 text-brand-900 xl:grid xl:h-dvh xl:grid-cols-2 xl:grid-rows-[minmax(0,1fr)] xl:overflow-hidden">
                <section
                    aria-label="Product information"
                    className="relative hidden flex-col overflow-hidden bg-gradient-to-br from-brand-900 via-brand-900 to-brand-600 px-6 py-5 text-white sm:px-8 xl:flex xl:px-16 xl:py-12 dark:border-r dark:border-cyan-400/30"
                >
                    {authPhotos.length > 0 && (
                        <>
                            <AuthPhotoSlideshow photos={authPhotos} />
                            <div aria-hidden="true" className="absolute inset-0 bg-brand-900/80" />
                        </>
                    )}

                    <div className="relative z-10 hidden max-w-lg xl:my-auto xl:block">
                        <p className="text-4xl font-semibold leading-tight xl:text-5xl">{headline}</p>
                        <p className="mt-5 max-w-md text-base leading-relaxed text-brand-100">{description}</p>
                        {asideNote && <p className="mt-8 text-sm font-medium text-brand-100">{asideNote}</p>}
                    </div>

                    <footer className="relative z-10 hidden text-xs leading-relaxed text-brand-100 xl:block">
                        Internal workspace for Manager, Staff, and Operator roles.
                    </footer>
                </section>

                <section
                    aria-labelledby="auth-heading"
                    className="flex flex-col items-center px-5 py-8 sm:px-8 xl:min-h-0 xl:overflow-y-auto xl:px-10 xl:py-8"
                >
                    <div className="my-auto w-full max-w-md xl:max-w-lg">
                        <div className="mb-4 flex justify-center lg:mb-5">
                            <TriscoLogo className="h-16 w-auto -translate-x-0.5 dark:drop-shadow-[0_0_14px_rgba(34,211,238,0.4)] lg:h-20 lg:-translate-x-1" />
                        </div>

                        {children}
                    </div>
                </section>
            </main>
            <FlashToaster />
        </>
    );
}
