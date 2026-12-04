<script lang="ts">
	import { page } from '$app/state';
	import Mascot from '#lib/components/Mascot.svelte';
</script>

<div class="flex flex-col items-center gap-4 py-16 text-center">
	<Mascot mood="sad" size={140} />
	<p class="pixel text-3xl text-dex-500">{page.status}</p>
	<h1 class="text-xl font-black">{page.error?.message}</h1>
	<a href="/" class="btn-primary">Zurück zum Dex</a>
</div>
