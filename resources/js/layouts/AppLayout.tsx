import { Link, router, usePage } from '@inertiajs/react';
import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions, Dialog, DialogBackdrop, DialogPanel, Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import FlashToaster from '../components/FlashToaster';
import { ChevronDownIcon, CloseIcon, LogoutIcon, MoonIcon, SunIcon, UserIcon } from '../components/ui/icons';
import TriscoLogo from '../components/TriscoLogo';
import { roleLabel } from '../lib/labels';
import { initialsOf } from '../lib/text';

type SharedProps = {
    auth: {
        user: {
            id: number;
            name: string;
            username: string;
            role: string | null;
            department: string | null;
            canHandleTickets: boolean;
            features: string[];
            avatar: string | null;
        } | null;
    };
    notifications: Array<{
        id: string;
        title: string;
        body: string | null;
        avatar: string | null;
        count: number;
        href: string;
    }>;
    navBadges: {
        tickets: number;
        projects: number;
    };
};

type AppLayoutProps = {
    children: ReactNode;
    contentClassName?: string;
};

type NavItem = {
    label: string;
    href: string;
    icon: ReactNode;
    available: boolean;
    badge?: number;
    children?: Array<{ label: string; href: string }>;
};

export default function AppLayout({ children, contentClassName }: AppLayoutProps) {
    const page = usePage<SharedProps>();
    const { auth, notifications } = page.props;
    const [navBadges, setNavBadges] = useState(
        page.props.navBadges ?? { tickets: 0, projects: 0 },
    );

    useEffect(() => {
        setNavBadges(page.props.navBadges ?? { tickets: 0, projects: 0 });
    }, [page.props.navBadges]);

    const navigation = getNavigation(
        auth.user?.role ?? null,
        navBadges,
        auth.user?.canHandleTickets ?? false,
        auth.user?.features ?? [],
    );
    const destinations = navDestinations(navigation);

    const [collapsed, setCollapsed] = useState(() => {
        const stored = window.localStorage.getItem('app-sidebar-collapsed');

        if (stored !== null) {
            return stored === 'true';
        }

        return window.innerWidth < 1440;
    });
    const [mobileOpen, setMobileOpen] = useState(false);

    const toggleCollapsed = () => {
        setCollapsed((current) => {
            const next = !current;
            window.localStorage.setItem('app-sidebar-collapsed', String(next));

            return next;
        });
    };

    const closeMobile = () => {
        setMobileOpen(false);
    };

    return (
        <>
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-brand-900 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
            >
                Skip to content
            </a>

            <div className="app-canvas grid h-dvh grid-cols-1 grid-rows-1 overflow-hidden text-slate-900 lg:grid-cols-[auto_minmax(0,1fr)]">
                <aside
                    id="app-sidebar"
                    className={`hidden border-r border-slate-200 bg-white transition-[width] duration-300 ease-out lg:block ${
                        collapsed ? 'w-20' : 'w-56 2xl:w-64'
                    }`}
                >
                    <SidebarContent collapsed={collapsed} navBadges={navBadges} />
                </aside>

                <div className="flex min-h-0 min-w-0 flex-col">
                    <header className="mx-3 mt-3 flex h-16 shrink-0 items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/85 px-3 shadow-lg shadow-brand-900/5 backdrop-blur-md sm:mx-4 sm:mt-4 sm:gap-3 sm:px-4 2xl:mx-6 2xl:mt-6">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            aria-label="Open navigation"
                            title="Open navigation"
                            aria-expanded={mobileOpen}
                            aria-controls="mobile-navigation"
                            className="grid size-11 place-items-center rounded-full text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 lg:hidden"
                        >
                            <MenuIcon />
                        </button>

                        <button
                            type="button"
                            onClick={toggleCollapsed}
                            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            aria-expanded={!collapsed}
                            aria-controls="app-sidebar"
                            className="hidden size-11 place-items-center rounded-full text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 lg:grid"
                        >
                            <PanelIcon />
                        </button>

                        <div className="min-w-0 flex-1">
                            <GlobalSearch destinations={destinations} />
                        </div>

                        <NotificationMenu notifications={notifications} />
                        <UserMenu user={auth.user} />
                    </header>

                    <main
                        id="main-content"
                        className={contentClassName ?? 'min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8'}
                    >
                        {children}
                    </main>
                </div>
            </div>

            <Dialog
                open={mobileOpen}
                onClose={closeMobile}
                aria-label="Navigation"
                className="relative z-50 lg:hidden"
            >
                <DialogBackdrop
                    transition
                    className="fixed inset-0 bg-brand-900/40 backdrop-blur-sm transition duration-200 ease-out data-[closed]:opacity-0"
                />
                <div className="fixed inset-0 overflow-hidden">
                    <DialogPanel
                        transition
                        id="mobile-navigation"
                        className="h-dvh w-64 max-w-[85vw] overflow-hidden bg-white text-brand-900 shadow-2xl transition duration-200 ease-out data-[closed]:-translate-x-full"
                    >
                        <SidebarContent
                            collapsed={false}
                            navBadges={navBadges}
                            onNavigate={closeMobile}
                            onClose={closeMobile}
                        />
                    </DialogPanel>
                </div>
            </Dialog>
            <FlashToaster />
        </>
    );
}

function SidebarContent({
    collapsed,
    navBadges,
    onNavigate,
    onClose,
}: {
    collapsed: boolean;
    navBadges: { tickets: number; projects: number };
    onNavigate?: () => void;
    onClose?: () => void;
}) {
    const page = usePage<SharedProps>();
    const url = page.url;
    const navigation = getNavigation(
        page.props.auth.user?.role ?? null,
        navBadges,
        page.props.auth.user?.canHandleTickets ?? false,
        page.props.auth.user?.features ?? [],
    );
    const destinations = navDestinations(navigation);

    const isActive = (href: string) => {
        if (href === '/') {
            return url === '/';
        }

        if (!url.startsWith(href)) {
            return false;
        }

        // The most specific destination wins, e.g. /user-management/announcement
        // is active instead of /user-management.
        return !destinations.some(
            (item) => item.href !== href && item.href.startsWith(`${href}/`) && url.startsWith(item.href),
        );
    };

    return (
        <div className="flex h-full flex-col">
            <div
                className={`flex h-16 shrink-0 items-center border-b border-slate-200 ${
                    collapsed ? 'justify-center px-2' : 'justify-between gap-3 px-4'
                }`}
            >
                {collapsed ? (
                    <img
                        src="/images/trisco/trisco-mark.png"
                        alt="TRISCO"
                        width={192}
                        height={192}
                        className="size-10 w-auto"
                    />
                ) : (
                    <TriscoLogo className="h-10 w-auto" />
                )}

                {onClose && !collapsed && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close navigation"
                        title="Close navigation"
                        className="grid size-11 place-items-center rounded-full text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                    >
                        <CloseIcon className="size-5" />
                    </button>
                )}
            </div>

            <nav aria-label="Main navigation" className="min-h-0 flex-1 overflow-y-auto px-2 py-4">
                <NavGroup
                    label=""
                    items={navigation.primary}
                    collapsed={collapsed}
                    isActive={isActive}
                    onNavigate={onNavigate}
                />

                {navigation.groups.map(
                    (group) =>
                        group.items.length > 0 && (
                            <NavGroup
                                key={group.label}
                                label={group.label}
                                items={group.items}
                                collapsed={collapsed}
                                isActive={isActive}
                                onNavigate={onNavigate}
                            />
                        ),
                )}
            </nav>
        </div>
    );
}

function NavGroup({
    label,
    items,
    collapsed,
    isActive,
    onNavigate,
}: {
    label: string;
    items: NavItem[];
    collapsed: boolean;
    isActive: (href: string) => boolean;
    onNavigate?: () => void;
}) {
    return (
        <div className="mb-5">
            {label && (
                <p
                    className={
                        collapsed
                            ? 'sr-only'
                            : 'px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500'
                    }
                >
                    {label}
                </p>
            )}
            <ul className="space-y-1">
                {items
                    .filter((item) => item.available)
                    .map((item) => (
                        <li key={item.label}>
                            <NavLink
                                item={item}
                                collapsed={collapsed}
                                isActive={isActive}
                                onNavigate={onNavigate}
                            />
                        </li>
                    ))}
            </ul>
        </div>
    );
}

function ChevronIcon({ open }: { open: boolean }) {
    return (
        <ChevronDownIcon
            className={`size-3.5 shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
    );
}

function NavLink({
    item,
    collapsed,
    isActive,
    onNavigate,
}: {
    item: NavItem;
    collapsed: boolean;
    isActive: (href: string) => boolean;
    onNavigate?: () => void;
}) {
    const active = isActive(item.href);
    const childActive = item.children?.some((child) => isActive(child.href)) ?? false;
    const [open, setOpen] = useState(childActive);

    useEffect(() => {
        if (childActive) {
            setOpen(true);
        }
    }, [childActive]);

    if (!item.available) {
        return (
            <span
                aria-disabled="true"
                title={`${item.label} (coming soon)`}
                className={`flex min-h-11 items-center gap-3 rounded-full px-3 text-sm font-medium text-slate-500 ${
                    collapsed ? 'justify-center' : ''
                }`}
            >
                <span aria-hidden="true" className="shrink-0">
                    {item.icon}
                </span>
                <span className={collapsed ? 'sr-only' : 'flex-1'}>{item.label}</span>
                {!collapsed && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 ring-1 ring-slate-200">
                        Soon
                    </span>
                )}
            </span>
        );
    }

    return (
        <div>
            <div
                className={`relative flex min-h-11 items-center rounded-full text-sm font-medium transition ${
                    collapsed ? 'justify-center' : ''
                } ${active ? 'bg-brand-900 text-white' : 'text-brand-900 hover:bg-slate-100'}`}
            >
                {item.children?.length && !collapsed ? (
                    <button
                        type="button"
                        onClick={() => setOpen((current) => !current)}
                        aria-expanded={open}
                        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-full px-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                    >
                        <span aria-hidden="true" className="shrink-0">
                            {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                        <span className="ml-auto shrink-0">
                            <ChevronIcon open={open} />
                        </span>
                    </button>
                ) : (
                    <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? 'page' : undefined}
                        aria-label={
                            item.badge ? `${item.label}, ${item.badge} unread messages` : undefined
                        }
                        title={collapsed ? item.label : undefined}
                        className={`flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-full px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                            collapsed ? 'justify-center' : ''
                        }`}
                    >
                        <span aria-hidden="true" className="shrink-0">
                            {item.icon}
                        </span>
                        <span className={collapsed ? 'sr-only' : 'truncate'}>{item.label}</span>
                        {item.badge ? (
                            <>
                                <span
                                    aria-hidden="true"
                                    className={`grid size-4 place-items-center rounded-full bg-red-600 text-white ${
                                        collapsed ? 'absolute right-1 top-1' : 'ml-auto'
                                    }`}
                                >
                                    <StarIcon />
                                </span>
                                <span className="sr-only">{item.badge} unread</span>
                            </>
                        ) : null}
                    </Link>
                )}
            </div>

            {item.children?.length && open && !collapsed ? (
                <ul className="ml-5 mt-1 space-y-0.5 border-l border-slate-200 pl-3">
                    {item.children.map((child) => {
                        const childIsActive = isActive(child.href);

                        return (
                            <li key={child.href}>
                                <Link
                                    href={child.href}
                                    onClick={onNavigate}
                                    aria-current={childIsActive ? 'page' : undefined}
                                    className={`flex min-h-9 items-center rounded-full px-3 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                                        childIsActive
                                            ? 'bg-brand-50 font-semibold text-brand-900'
                                            : 'text-slate-600 hover:bg-slate-100 hover:text-brand-900'
                                    }`}
                                >
                                    {child.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            ) : null}
        </div>
    );
}

function StarIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-2.5">
            <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9Z" />
        </svg>
    );
}

function GlobalSearch({ destinations }: { destinations: NavItem[] }) {
    const [query, setQuery] = useState('');

    const matches = useMemo(() => {
        const term = query.trim().toLowerCase();

        if (!term) {
            return destinations;
        }

        return destinations.filter((item) => item.label.toLowerCase().includes(term));
    }, [destinations, query]);

    return (
        <Combobox
            value={null}
            onChange={(item: NavItem | null) => {
                if (item) {
                    setQuery('');
                    router.visit(item.href);
                }
            }}
            onClose={() => setQuery('')}
        >
            <div className="relative w-full max-w-xl 2xl:max-w-2xl">
                <label htmlFor="global-search" className="sr-only">
                    Global search
                </label>
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-3 z-10 grid place-items-center text-brand-600"
                >
                    <SearchIcon />
                </span>
                <ComboboxInput
                    id="global-search"
                    placeholder="Search pages and actions"
                    autoComplete="off"
                    onChange={(event) => setQuery(event.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-brand-900 outline-none transition hover:border-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-600"
                />

                <ComboboxOptions
                    anchor="bottom start"
                    className="z-30 w-[var(--input-width)] overflow-hidden rounded-2xl border border-slate-200 bg-white py-1 shadow-xl [--anchor-gap:0.5rem]"
                >
                    {matches.length > 0 ? (
                        matches.map((item) => (
                            <ComboboxOption
                                key={item.href}
                                value={item}
                                className="flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm text-slate-800 data-[focus]:bg-slate-100 data-[focus]:text-brand-900"
                            >
                                <span aria-hidden="true" className="shrink-0 text-brand-600">
                                    {item.icon}
                                </span>
                                <span className="min-w-0 truncate" title={item.label}>
                                    {item.label}
                                </span>
                            </ComboboxOption>
                        ))
                    ) : (
                        <div className="px-4 py-3 text-sm text-slate-500">No matching pages.</div>
                    )}
                </ComboboxOptions>
            </div>
        </Combobox>
    );
}

function NotificationMenu({ notifications }: { notifications: SharedProps['notifications'] }) {
    const total = notifications.reduce((sum, item) => sum + item.count, 0);

    return (
        <Menu as="div" className="relative">
            <MenuButton
                type="button"
                aria-label={total > 0 ? `Notifications, ${total} unread` : 'Notifications'}
                title="Notifications"
                className="relative grid size-11 place-items-center rounded-full text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
            >
                <BellIcon />
                {total > 0 && (
                    <span
                        aria-hidden="true"
                        className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-red-600 text-white"
                    >
                        <StarIcon />
                    </span>
                )}
            </MenuButton>

            <MenuItems
                transition
                anchor="bottom end"
                className="z-30 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl transition duration-150 ease-out [--anchor-gap:0.5rem] data-[closed]:scale-95 data-[closed]:opacity-0"
            >
                <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Notifications
                </p>
                {notifications.length > 0 ? (
                    notifications.map((item) => (
                        <MenuItem
                            key={item.id}
                            as={Link}
                            href={item.href}
                            className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm text-brand-900 transition data-[focus]:bg-slate-100"
                        >
                            {item.avatar ? (
                                <img
                                    src={item.avatar}
                                    alt=""
                                    className="mt-0.5 size-8 shrink-0 rounded-full object-cover"
                                />
                            ) : (
                                <span
                                    aria-hidden="true"
                                    className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-brand-900 text-xs font-semibold text-white"
                                >
                                    {item.title.slice(0, 1).toUpperCase()}
                                </span>
                            )}
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium" title={item.title}>
                                    {item.title}
                                </span>
                                {item.body && (
                                    <span
                                        className="mt-0.5 block truncate text-xs text-slate-500"
                                        title={item.body}
                                    >
                                        {item.body}
                                    </span>
                                )}
                            </span>
                            {item.count > 1 && (
                                <span className="shrink-0 rounded-full bg-brand-900 px-2 py-0.5 text-xs font-semibold text-white">
                                    {item.count}
                                </span>
                            )}
                        </MenuItem>
                    ))
                ) : (
                    <p className="px-3 py-4 text-sm text-slate-500">No new notifications.</p>
                )}
            </MenuItems>
        </Menu>
    );
}

function UserMenu({ user }: { user: SharedProps['auth']['user'] }) {
    const initials = initialsOf(user?.name);
    const [dark, setDark] = useState(
        () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
    );

    const toggleTheme = () => {
        const next = !dark;
        setDark(next);
        document.documentElement.classList.toggle('dark', next);
        window.localStorage.setItem('theme', next ? 'dark' : 'light');
    };

    return (
        <Menu as="div" className="relative">
            <MenuButton
                type="button"
                aria-label={`${user?.name ?? 'User'} ${roleLabel(user?.role)} - open user menu`}
                title="User menu"
                className="flex min-h-11 items-center gap-2 rounded-full px-1.5 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
            >
                {user?.avatar ? (
                    <img
                        src={user.avatar}
                        alt=""
                        width={36}
                        height={36}
                        className="size-9 rounded-full object-cover ring-1 ring-slate-200"
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className="grid size-9 place-items-center rounded-full bg-brand-900 text-xs font-semibold text-white"
                    >
                        {initials}
                    </span>
                )}
                <span className="hidden min-w-0 text-left sm:block">
                    <span className="block max-w-32 truncate text-sm font-medium text-brand-900" title={user?.name}>
                        {user?.name}
                    </span>
                    <span className="block text-xs text-slate-500">{roleLabel(user?.role)}</span>
                </span>
            </MenuButton>

            <MenuItems
                transition
                anchor="bottom end"
                className="z-30 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl transition duration-150 ease-out [--anchor-gap:0.5rem] data-[closed]:scale-95 data-[closed]:opacity-0"
            >
                <div className="px-3 py-2">
                    <p className="truncate text-sm font-medium text-brand-900" title={user?.name}>{user?.name}</p>
                    <p className="truncate text-xs text-slate-500" title={`@${user?.username}`}>@{user?.username}</p>
                </div>
                <MenuItem
                    as={Link}
                    href="/profile"
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-brand-900 transition data-[focus]:bg-slate-100"
                >
                    <UserIcon className="size-5" />
                    My profile
                </MenuItem>
                <MenuItem
                    as="button"
                    type="button"
                    onClick={toggleTheme}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-brand-900 transition data-[focus]:bg-slate-100"
                >
                    {dark ? <SunIcon className="size-5" /> : <MoonIcon className="size-5" />}
                    {dark ? 'Light mode' : 'Dark mode'}
                </MenuItem>
                <MenuItem
                    as="button"
                    type="button"
                    onClick={() => router.post('/logout')}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-red-700 transition data-[focus]:bg-red-50"
                >
                    <LogoutIcon className="size-5" />
                    Sign out
                </MenuItem>
            </MenuItems>
        </Menu>
    );
}

function getNavigation(
    role: string | null,
    badges: { tickets: number; projects: number } = { tickets: 0, projects: 0 },
    canHandleTickets = false,
    features: string[] = [],
): { primary: NavItem[]; groups: Array<{ label: string; items: NavItem[] }> } {
    const isSuperuser = role === 'superuser';
    const canViewReports = isSuperuser || role === 'manager';
    const has = (feature: string) => features.includes(feature);

    return {
        primary: [{ label: 'Dashboard', href: '/', icon: <DashboardIcon />, available: true }],
        groups: [
            {
                label: 'Workspace',
                items: [
                    {
                        label: 'Projects',
                        href: '/projects',
                        icon: <ProjectsIcon />,
                        available: has('projects'),
                        badge: badges.projects,
                    },
                    {
                        label: 'Ticketing',
                        href: '/tickets',
                        icon: <TicketIcon />,
                        available: canHandleTickets && has('ticketing'),
                        badge: badges.tickets,
                    },
                ],
            },
            {
                label: 'Insights',
                items: canViewReports
                    ? [
                          {
                              label: 'Reports',
                              href: '/reports',
                              icon: <ChartIcon />,
                              available: has('reports'),
                          },
                          {
                              label: 'Performance',
                              href: '/performance',
                              icon: <PerformanceIcon />,
                              available: has('performance'),
                          },
                      ]
                    : [],
            },
            {
                label: 'Administration',
                items: isSuperuser
                    ? [
                          {
                              label: 'Setting',
                              href: '/settings',
                              icon: <GearIcon />,
                              available: has('settings'),
                              children: [
                                  ...(has('user_management')
                                      ? [{ label: 'User control', href: '/user-management' }]
                                      : []),
                                  ...(has('announcement')
                                      ? [
                                            {
                                                label: 'Announcement text',
                                                href: '/user-management/announcement',
                                            },
                                        ]
                                      : []),
                                  ...(has('settings')
                                      ? [{ label: 'Feature management', href: '/settings/features' }]
                                      : []),
                              ],
                          },
                          {
                              label: 'Asset',
                              href: '/settings/assets',
                              icon: <AssetIcon />,
                              available: has('settings'),
                              children: [
                                  { label: 'Master asset', href: '/settings/master-assets' },
                                  { label: 'Data asset', href: '/settings/assets' },
                              ],
                          },
                      ]
                    : role === 'manager'
                      ? [
                            {
                                label: 'Department',
                                href: '/user-management',
                                icon: <DepartmentIcon />,
                                available: has('user_management'),
                            },
                        ]
                      : [],
            },
        ],
    };
}

function navDestinations(navigation: ReturnType<typeof getNavigation>): NavItem[] {
    return [...navigation.primary, ...navigation.groups.flatMap((group) => group.items)]
        .filter((item) => item.available)
        .flatMap((item) => [
            item,
            ...(item.children ?? []).map((child) => ({
                label: child.label,
                href: child.href,
                icon: item.icon,
                available: true,
            })),
        ]);
}

function Icon({ children }: { children: ReactNode }) {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-5"
        >
            {children}
        </svg>
    );
}

function DashboardIcon() {
    return (
        <Icon>
            <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </Icon>
    );
}

function ProjectsIcon() {
    return (
        <Icon>
            <path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h3l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" />
        </Icon>
    );
}

function TicketIcon() {
    return (
        <Icon>
            <path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4Z" />
            <path d="M12 6v12" strokeDasharray="2 2" />
        </Icon>
    );
}

function ChartIcon() {
    return (
        <Icon>
            <path d="M4 20h16" />
            <path d="M7 20v-6M12 20V8M17 20v-9" />
        </Icon>
    );
}

function PerformanceIcon() {
    return (
        <Icon>
            <path d="M4 14a8 8 0 0 1 16 0" />
            <path d="M12 14l4-4" />
            <circle cx="12" cy="14" r="1" />
        </Icon>
    );
}

function DepartmentIcon() {
    return (
        <Icon>
            <path d="M4 20h16" />
            <path d="M6 20V5.5A1.5 1.5 0 0 1 7.5 4h6A1.5 1.5 0 0 1 15 5.5V20" />
            <path d="M15 9h2.5A1.5 1.5 0 0 1 19 10.5V20" />
            <path d="M8.5 8h1M8.5 11.5h1M8.5 15h1M11.5 8h1M11.5 11.5h1M11.5 15h1" />
        </Icon>
    );
}

function GearIcon() {    return (
        <Icon>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.11 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34H9a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" />
        </Icon>
    );
}

function AssetIcon() {
    return (
        <Icon>
            <path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z" />
            <path d="m4 7 8 4 8-4M12 11v10" />
        </Icon>
    );
}

function MenuIcon() {
    return (
        <Icon>
            <path d="M4 7h16M4 12h16M4 17h16" />
        </Icon>
    );
}

function PanelIcon() {
    return (
        <Icon>
            <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
            <path d="M9.5 4.5v15" />
        </Icon>
    );
}

function SearchIcon() {
    return (
        <Icon>
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4 4" />
        </Icon>
    );
}

function BellIcon() {
    return (
        <Icon>
            <path d="M18 9a6 6 0 0 0-12 0c0 5-2 6-2 6h16s-2-1-2-6" />
            <path d="M10 19a2 2 0 0 0 4 0" />
        </Icon>
    );
}

