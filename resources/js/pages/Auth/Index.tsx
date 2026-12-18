import { Head, useForm } from '@inertiajs/react';
import { useLayoutEffect, useRef, useState } from 'react';
import AuthModeSwitch, { type AuthMode } from '../../components/AuthModeSwitch';
import AuthLayout from '../../layouts/AuthLayout';
import RegisterForm, { type RegisterFormData } from './partials/RegisterForm';
import SignInForm, { type SignInFormData } from './partials/SignInForm';

type AuthProps = {
    mode: AuthMode;
};

export default function Auth({ mode }: AuthProps) {
    const signInForm = useForm<SignInFormData>({
        username: '',
        password: '',
        remember: false,
    });
    const registerForm = useForm<RegisterFormData>({
        name: '',
        username: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const contentRef = useRef<HTMLDivElement>(null);
    const [contentHeight, setContentHeight] = useState<number>();

    useLayoutEffect(() => {
        const element = contentRef.current;

        if (!element) {
            return;
        }

        let frame: number | undefined;

        const measure = () => {
            const height = element.getBoundingClientRect().height;
            frame = requestAnimationFrame(() => setContentHeight(height));
        };

        measure();

        const observer = new ResizeObserver(measure);
        observer.observe(element);

        return () => {
            observer.disconnect();

            if (frame) {
                cancelAnimationFrame(frame);
            }
        };
    }, [mode]);

    const isLogin = mode === 'login';

    return (
        <>
            <Head title={isLogin ? 'Sign in' : 'Create account'} />

            <AuthLayout
                headline={
                    isLogin
                        ? 'Work and project monitoring, in one place.'
                        : 'Create your TRISCO account.'
                }
                description={
                    isLogin
                        ? 'Projects, tickets, and team performance across departments, with access that adapts to your role.'
                        : 'Set up your account with your email and details to access projects, tickets, and team performance.'
                }
                asideNote={isLogin ? 'Projects / Tickets / Performance' : 'Email / Username / Password'}
            >
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-brand-900/5 sm:p-6 dark:border-cyan-400/30 dark:shadow-[0_0_36px_-12px_rgba(34,211,238,0.5)]">
                    <AuthModeSwitch mode={mode} />

                    <div
                        className="overflow-hidden transition-[height] duration-300 ease-out"
                        style={{ height: contentHeight }}
                    >
                        <div ref={contentRef} key={mode} className="auth-form-enter">
                            {isLogin ? <SignInForm form={signInForm} /> : <RegisterForm form={registerForm} />}
                        </div>
                    </div>
                </div>
            </AuthLayout>
        </>
    );
}
