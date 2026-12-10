<script lang="ts">
	import type { LayoutProps } from './$types';
	import './layout.css';
	import { beforeNavigate } from '$app/navigation';
	import { navigating, page, updated } from '$app/state';
	import { BookOpen, Plus, Search, Settings, Sparkles } from '@lucide/svelte';

	let { data, children }: LayoutProps = $props();

	// After a deploy an open tab (above all the installed app) still runs the old code against the
	// new server. Once SvelteKit has seen the new version, the next navigation loads the page fully.
	beforeNavigate(({ willUnload, to }) => {
		if (updated.current && !willUnload && to?.url) location.href = to.url.href;
	});
	const busy = $derived(!!navigating.to);
	let q = $state(page.url.pathname === '/search' ? (page.url.searchParams.get('q') ?? '') : '');
	const nav = [
		{ href: '/', label: 'Dex', short: 'Dex', icon: BookOpen },
		{ href: '/ideas', label: 'Alle Ideen', short: 'Ideen', icon: Sparkles },
		{ href: '/einrichten', label: 'Einrichten', short: 'Einrichten', icon: Settings }
	];
	const firstName = $derived(data.user.name.split(' ')[0] || data.user.username);
	const active = (href: string) =>
		href === '/'
			? page.url.pathname === '/' || /^\/(p|a)\//.test(page.url.pathname)
			: page.url.pathname.startsWith(href);
</script>

<svelte:head><title>GiftDex</title></svelte:head>

<div class="min-h-dvh bg-dex-500 p-0 sm:p-3">
	<div
		class="mx-auto flex min-h-dvh max-w-6xl flex-col overflow-hidden bg-cream shadow-2xl sm:min-h-[calc(100dvh-1.5rem)] sm:rounded-[2.25rem] sm:ring-4 sm:ring-dex-700/40 dark:bg-ink-950"
	>
		<!-- dex shell -->
		<!-- installed app (viewport-fit=cover): keep clear of the notch and the status bar -->
		<header
			class="relative bg-dex-500 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-5 text-white sm:px-6"
		>
			<div class="flex flex-wrap items-center gap-x-4 gap-y-3">
				<!-- the big lens: quick way to a new idea -->
				<a
					href="/add"
					class="group relative shrink-0 rounded-full focus-visible:outline-4 focus-visible:outline-white"
					aria-label="Neue Idee erfassen"
					title="Neue Idee erfassen"
				>
					<span
						class="lens {busy
							? 'lens-busy'
							: ''} relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-sky-300 to-lens transition group-hover:scale-105"
					>
						<span class="absolute top-2.5 left-3 h-3.5 w-3.5 rounded-full bg-white/80"></span>
						<Plus
							size={26}
							strokeWidth={3}
							class="text-white opacity-0 drop-shadow transition group-hover:opacity-100 group-focus-visible:opacity-100"
							aria-hidden="true"
						/>
					</span>
					<span
						class="absolute -right-1 -bottom-1 grid h-6 w-6 place-items-center rounded-full bg-white text-dex-600 shadow ring-2 ring-dex-500"
						aria-hidden="true"
					>
						<Plus size={14} strokeWidth={3.5} />
					</span>
				</a>
				<a href="/" class="flex items-center gap-4" aria-label="GiftDex Startseite">
					<span class="flex gap-1.5" aria-hidden="true">
						<span class="h-3.5 w-3.5 rounded-full bg-dex-700 ring-2 ring-ink-900/30"></span>
						<span class="h-3.5 w-3.5 rounded-full bg-yellow-300 ring-2 ring-ink-900/30"></span>
						<span class="h-3.5 w-3.5 rounded-full bg-mint-300 ring-2 ring-ink-900/30"></span>
					</span>
					<span class="pixel text-xl drop-shadow-[0_2px_0_rgba(0,0,0,0.25)] sm:text-2xl">
						GiftDex
					</span>
				</a>
				<!-- phone: own name top right; larger screens show it next to the menu -->
				<span
					class="ml-auto max-w-[40%] truncate rounded-full bg-dex-600/60 px-3 py-1 text-sm font-extrabold sm:hidden"
					title={data.user.username}
				>
					👋 {firstName}
				</span>
				<form action="/search" method="GET" class="w-full sm:ml-auto sm:max-w-sm" role="search">
					<label class="relative block">
						<span class="sr-only">Suchen</span>
						<Search
							size={18}
							class="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-400"
							aria-hidden="true"
						/>
						<input
							name="q"
							bind:value={q}
							type="search"
							placeholder="Personen & Ideen suchen…"
							class="w-full rounded-full border-0 bg-white py-2.5 pr-4 pl-10 text-ink-800 shadow-inner ring-4 ring-dex-700/30 placeholder:text-ink-300 focus:ring-lens focus:outline-none"
						/>
					</label>
				</form>
			</div>
			<nav class="mt-4 grid grid-cols-3 gap-2 sm:flex sm:items-center" aria-label="Hauptnavigation">
				{#each nav as n (n.href)}
					<a
						href={n.href}
						class="inline-flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-sm font-extrabold whitespace-nowrap transition sm:px-4 {active(
							n.href
						)
							? 'bg-white text-dex-600 shadow-pop'
							: 'bg-dex-600/60 text-white hover:bg-dex-600'}"
						aria-current={active(n.href) ? 'page' : undefined}
					>
						<n.icon size={16} class="shrink-0" aria-hidden="true" />
						<span class="sm:hidden">{n.short}</span>
						<span class="hidden sm:inline">{n.label}</span>
					</a>
				{/each}
				<span
					class="ml-auto hidden truncate text-sm font-bold text-white/90 sm:inline"
					title={data.user.username}
				>
					👋 {firstName}
				</span>
			</nav>
			<!-- hinge -->
			<div
				class="absolute right-0 -bottom-2 left-0 h-4 rounded-t-[50%] bg-cream dark:bg-ink-950"
				aria-hidden="true"
			></div>
		</header>

		<main class="flex-1 px-4 pt-4 pb-10 sm:px-8">
			{@render children()}
		</main>

		<footer
			class="flex items-center justify-between border-t-4 border-dashed border-ink-100 px-6 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-xs text-ink-400 dark:border-ink-800"
		>
			<span class="pixel">GiftDex v{data.version}</span>
			<span>Mit 💖 gesammelt</span>
		</footer>
	</div>
</div>
