<!DOCTYPE html>
<html lang="en-US">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">

        <link rel="icon" type="image/png" href="/images/trisco/trisco-emblem.png">
        <link rel="apple-touch-icon" href="/images/trisco/trisco-emblem.png">

        <script>
            (() => {
                // Default terang. Mode gelap hanya aktif jika dipilih lewat toggle.
                const stored = localStorage.getItem('theme');
                const dark = stored === 'dark';
                document.documentElement.classList.toggle('dark', dark);
            })();
        </script>

        <title inertia>{{ config('app.name', 'Project Management') }}</title>

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx'])
        @inertiaHead
    </head>
    <body class="bg-brand-50 font-sans text-slate-900 antialiased">
        @inertia
    </body>
</html>
