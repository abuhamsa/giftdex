<script lang="ts">
	import type { LayoutProps } from './$types';
	import './layout.css';
	import { navigating, page } from '$app/state';
	import { Search, Sparkles, Bookmark, BookOpen } from '@lucide/svelte';

	let { data, children }: LayoutProps = $props();
	const busy = $derived(!!navigating.to);
	let q = $state(page.url.pathname === '/search' ? (page.url.searchParams.get('q') ?? '') : '');
	const nav = [
		{ href: '/', label: 'Dex', icon: BookOpen },
		{ href: '/ideas', label: 'Alle Ideen', icon: Sparkles },
		{ href: '/lesezeichen', label: 'Lesezeichen', icon: Bookmark }
	];
	const active = (href: string) =>
		href === '/'
			? page.url.pathname === '/' || page.url.pathname.startsWith('/p/')
			: page.url.pathname.startsWith(href);
</script>

<svelte:head><title>GiftDex</title></svelte:head>

<div class="min-h-dvh bg-dex-500 p-0 sm:p-3">
	<div
		class="mx-auto flex min-h-dvh max-w-6xl flex-col overflow-hidden bg-cream shadow-2xl sm:min-h-[calc(100dvh-1.5rem)] sm:rounded-[2.25rem] sm:ring-4 sm:ring-dex-700/40 dark:bg-ink-950"
	>
		<!-- dex shell -->
		<header class="relative bg-dex-500 px-4 pt-4 pb-5 text-white sm:px-6">
			<div class="flex items-center gap-4">
				<a href="/" class="flex items-center gap-4" aria-label="GiftDex Startseite">
					<span
						class="lens {busy
							? 'lens-busy'
							: ''} relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-300 to-lens"
					>
						<span class="absolute top-2.5 left-3 h-3.5 w-3.5 rounded-full bg-white/80"></span>
					</span>
					<span class="flex gap-1.5" aria-hidden="true">
						<span class="h-3.5 w-3.5 rounded-full bg-dex-700 ring-2 ring-ink-900/30"></span>
						<span class="h-3.5 w-3.5 rounded-full bg-yellow-300 ring-2 ring-ink-900/30"></span>
						<span class="h-3.5 w-3.5 rounded-full bg-mint-300 ring-2 ring-ink-900/30"></span>
					</span>
					<span class="hidden pixel text-2xl drop-shadow-[0_2px_0_rgba(0,0,0,0.25)] sm:inline">
						GiftDex
					</span>
				</a>
				<form action="/search" method="GET" class="ml-auto w-full max-w-sm" role="search">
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
			<nav class="mt-4 flex items-center gap-2" aria-label="Hauptnavigation">
				{#each nav as n (n.href)}
					<a
						href={n.href}
						class="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-extrabold transition {active(
							n.href
						)
							? 'bg-white text-dex-600 shadow-pop'
							: 'bg-dex-600/60 text-white hover:bg-dex-600'}"
						aria-current={active(n.href) ? 'page' : undefined}
					>
						<n.icon size={16} aria-hidden="true" />{n.label}
					</a>
				{/each}
				<span class="ml-auto truncate text-sm font-bold text-white/90" title={data.user.username}>
					👋 {data.user.name.split(' ')[0]}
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
			class="flex items-center justify-between border-t-4 border-dashed border-ink-100 px-6 py-3 text-xs text-ink-400 dark:border-ink-800"
		>
			<span class="pixel">GiftDex v{data.version}</span>
			<span>Mit 💖 gesammelt</span>
		</footer>
	</div>
</div>
