import { Link } from '@inertiajs/react';
import { type VariantProps } from 'class-variance-authority';
import { type ComponentProps } from 'react';
import { buttonVariants } from './Button';
import { cn } from '../../lib/utils';

type LinkButtonProps = ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>;

/**
 * Link navigasi dengan tampilan yang sama seperti Button.
 */
export default function LinkButton({ className, variant, size, ...props }: LinkButtonProps) {
    return <Link className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
