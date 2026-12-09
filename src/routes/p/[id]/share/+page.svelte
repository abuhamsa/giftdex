<script lang="ts">
	import type { PageProps } from './$types';
	import { enhance } from '$app/forms';
	import Mascot from '#lib/components/Mascot.svelte';
	import { ShieldCheck, Trash2, UserPlus } from '@lucide/svelte';

	let { data, form }: PageProps = $props();
	const p = $derived(data.person);
	const available = $derived(
		data.users.filter((u) => u.id !== p.linkedUserId && !data.shares.some((s) => s.userId === u.id))
	);
	const roleLabel = { owner: 'Besitzer:in', edit: 'Darf bearbeiten', view: 'Darf ansehen' };
</script>

<svelte:head><title>{p.name} teilen · GiftDex</title></svelte:head>

<a href="/p/{p.id}" class="mb-2 btn-ghost">← {p.name}</a>
<h1 class="mb-6 text-3xl font-black">{p.emoji} {p.name} teilen</h1>

{#if form?.message}
	<p class="mb-4 rounded-2xl bg-dex-100 px-4 py-3 font-bold text-dex-800" role="alert">
		{form.message}
	</p>
{/if}

{#if p.role !== 'owner'}
	<div class="max-w-xl space-y-4 card p-6">
		<p>
			<b>{p.ownerName}</b> hat {p.name} mit allen Anlässen mit dir geteilt. Du darfst
			{p.role === 'edit'
				? 'alles bearbeiten'
				: 'Ideen ansehen, hinzufügen, bewerten und reservieren'}.
		</p>
		<ul class="space-y-1">
			{#each data.members as m (m.userId)}
				<li class="flex justify-between">
					<span class="font-bold">{m.name}</span><span class="text-ink-500">
						{roleLabel[m.role]}
					</span>
				</li>
			{/each}
		</ul>
		<form
			method="POST"
			action="?/leave"
			use:enhance={({ cancel }) => {
				if (!confirm(`Bei ${p.name} nicht mehr mitsammeln?`)) cancel();
			}}
		>
			<button class="btn-danger">Nicht mehr mitsammeln</button>
		</form>
	</div>
{:else}
	<div class="grid gap-6 lg:grid-cols-2">
		<section class="space-y-4 card p-6">
			<h2 class="text-lg font-black">🤝 Gemeinsam sammeln</h2>
			<p class="text-sm text-ink-500 dark:text-ink-300">
				Wer hier steht, sieht alle Anlässe und Ideen für {p.name}, kann neue hinzufügen, bewerten
				und reservieren. «Darf bearbeiten» erlaubt zusätzlich, das Profil und alle Ideen zu ändern.
			</p>
			{#if data.shares.length}
				<ul class="divide-y divide-ink-100 dark:divide-ink-800">
					{#each data.shares as s (s.userId)}
						<li class="flex flex-wrap items-center gap-2 py-2">
							<span class="font-bold">{s.name}</span><span class="text-xs text-ink-400">
								@{s.username}
							</span>
							<form method="POST" action="?/role" use:enhance class="ml-auto">
								<input type="hidden" name="userId" value={s.userId} />
								<select
									name="role"
									class="input w-auto py-1.5 text-sm"
									value={s.role}
									onchange={(e) => e.currentTarget.form?.requestSubmit()}
									aria-label="Rolle von {s.name}"
								>
									<option value="view">Darf ansehen</option>
									<option value="edit">Darf bearbeiten</option>
								</select>
							</form>
							<form method="POST" action="?/remove" use:enhance>
								<input type="hidden" name="userId" value={s.userId} />
								<button class="btn-ghost" aria-label="{s.name} entfernen">
									<Trash2 size={16} />
								</button>
							</form>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-ink-400">Noch mit niemandem geteilt: nur du siehst {p.name}.</p>
			{/if}

			{#if available.length}
				<form
					method="POST"
					action="?/add"
					use:enhance
					class="flex flex-wrap gap-2 border-t-2 border-dashed border-ink-100 pt-4 dark:border-ink-800"
				>
					<select name="userId" class="input flex-1" required aria-label="Person auswählen">
						<option value="">Mit … teilen</option>
						{#each available as u (u.id)}<option value={u.id}>
								{u.name} (@{u.username})
							</option>{/each}
					</select>
					<select name="role" class="input w-auto" aria-label="Rolle">
						<option value="view">Darf ansehen</option>
						<option value="edit">Darf bearbeiten</option>
					</select>
					<button class="btn-primary"><UserPlus size={16} /> Teilen</button>
				</form>
			{:else}
				<p class="text-sm text-ink-400">
					Teilen geht mit allen, die sich schon einmal bei GiftDex angemeldet haben.
				</p>
			{/if}
		</section>

		<section class="space-y-4 card p-6">
			<h2 class="flex items-center gap-2 text-lg font-black">
				<ShieldCheck size={20} /> Überraschungsschutz
			</h2>
			<div class="flex gap-4">
				<Mascot mood="wow" size={72} class="shrink-0" />
				<p class="text-sm text-ink-500 dark:text-ink-300">
					Nutzt {p.name} selbst GiftDex? Dann verknüpfe das Konto hier. Dieses Konto kann {p.name} danach
					nie sehen: nicht im Dex, nicht in der Suche, auch nicht über einen Link.
				</p>
			</div>
			<form method="POST" action="?/link" use:enhance class="flex flex-wrap gap-2">
				<select
					name="userId"
					class="input flex-1"
					value={p.linkedUserId ?? ''}
					aria-label="GiftDex-Konto von {p.name}"
				>
					<option value="">Hat kein GiftDex-Konto</option>
					{#each data.users as u (u.id)}<option value={u.id}>
							{u.name} (@{u.username})
						</option>{/each}
				</select>
				<button class="btn-soft">Speichern</button>
			</form>
			{#if p.linkedUserName}
				<p class="text-sm font-bold text-mint-900 dark:text-mint-300">
					✔ Geschützt vor {p.linkedUserName}
				</p>
			{/if}
		</section>
	</div>
{/if}
