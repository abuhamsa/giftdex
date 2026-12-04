<script lang="ts">
	// "Giffy", the GiftDex mascot: a little gift box with a face.
	let {
		mood = 'happy',
		size = 96,
		class: klass = ''
	}: { mood?: 'happy' | 'sleepy' | 'wow' | 'sad'; size?: number; class?: string } = $props();
</script>

<svg
	viewBox="0 0 120 120"
	width={size}
	height={size}
	class={klass}
	role="img"
	aria-label="Giffy, das GiftDex-Maskottchen"
>
	<ellipse cx="60" cy="112" rx="34" ry="5" fill="#1e1a2f" opacity="0.12" />
	<!-- bow -->
	<path
		d="M60 34 C44 14 26 20 34 32 C38 38 50 37 60 34 Z"
		fill="#ff94a5"
		stroke="#1e1a2f"
		stroke-width="3"
		stroke-linejoin="round"
	/>
	<path
		d="M60 34 C76 14 94 20 86 32 C82 38 70 37 60 34 Z"
		fill="#ff94a5"
		stroke="#1e1a2f"
		stroke-width="3"
		stroke-linejoin="round"
	/>
	<!-- lid -->
	<rect
		x="16"
		y="34"
		width="88"
		height="20"
		rx="8"
		fill="#ef4b5f"
		stroke="#1e1a2f"
		stroke-width="3"
	/>
	<!-- box -->
	<rect
		x="22"
		y="52"
		width="76"
		height="56"
		rx="12"
		fill="#fff9f2"
		stroke="#1e1a2f"
		stroke-width="3"
	/>
	<rect x="54" y="34" width="12" height="74" fill="#ffc2cc" stroke="#1e1a2f" stroke-width="3" />
	<circle cx="60" cy="34" r="6" fill="#ef4b5f" stroke="#1e1a2f" stroke-width="3" />
	<!-- cheeks -->
	<ellipse cx="34" cy="86" rx="6" ry="3.5" fill="#ff94a5" opacity="0.8" />
	<ellipse cx="86" cy="86" rx="6" ry="3.5" fill="#ff94a5" opacity="0.8" />
	<!-- face (left and right of the ribbon) -->
	{#if mood === 'sleepy'}
		<path
			d="M32 76 q6 5 12 0"
			stroke="#1e1a2f"
			stroke-width="3"
			fill="none"
			stroke-linecap="round"
		/>
		<path
			d="M76 76 q6 5 12 0"
			stroke="#1e1a2f"
			stroke-width="3"
			fill="none"
			stroke-linecap="round"
		/>
	{:else if mood === 'wow'}
		<circle cx="38" cy="75" r="5" fill="#1e1a2f" /><circle cx="36.5" cy="73" r="1.8" fill="#fff" />
		<circle cx="82" cy="75" r="5" fill="#1e1a2f" /><circle cx="80.5" cy="73" r="1.8" fill="#fff" />
	{:else if mood === 'sad'}
		<circle cx="38" cy="77" r="4" fill="#1e1a2f" />
		<circle cx="82" cy="77" r="4" fill="#1e1a2f" />
		<path d="M30 70 l10 -3" stroke="#1e1a2f" stroke-width="2.5" stroke-linecap="round" />
		<path d="M90 70 l-10 -3" stroke="#1e1a2f" stroke-width="2.5" stroke-linecap="round" />
	{:else}
		<path
			d="M32 78 q6 -7 12 0"
			stroke="#1e1a2f"
			stroke-width="3.5"
			fill="none"
			stroke-linecap="round"
		/>
		<path
			d="M76 78 q6 -7 12 0"
			stroke="#1e1a2f"
			stroke-width="3.5"
			fill="none"
			stroke-linecap="round"
		/>
	{/if}
	<!-- mouth sits on the ribbon -->
	{#if mood === 'wow'}
		<ellipse cx="60" cy="92" rx="4" ry="5" fill="#1e1a2f" />
	{:else if mood === 'sad'}
		<path
			d="M54 96 q6 -6 12 0"
			stroke="#1e1a2f"
			stroke-width="3"
			fill="none"
			stroke-linecap="round"
		/>
	{:else}
		<path
			d="M54 90 q3 4 6 0 q3 4 6 0"
			stroke="#1e1a2f"
			stroke-width="3"
			fill="none"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{/if}
</svg>
