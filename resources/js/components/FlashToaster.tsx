import { usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { Toaster, toast } from 'sonner';

type SharedProps = {
    flash: { status?: string | null };
};

export default function FlashToaster() {
    const { flash } = usePage<SharedProps>().props;

    useEffect(() => {
        if (flash.status) {
            toast.success(flash.status);
        }
    }, [flash.status]);

    return (
        <Toaster
            position="bottom-right"
            duration={15000}
            expand
            visibleToasts={5}
            gap={8}
            swipeDirections={['left', 'right']}
            toastOptions={{
                classNames: {
                    toast: 'rounded-2xl border border-slate-200 bg-white text-brand-900 shadow-xl',
                    title: 'text-sm font-medium',
                    description: 'text-sm text-slate-700',
                },
            }}
        />
    );
}
