<script lang="ts">
	import type { ProjectStatus } from '$lib/types';

	let { status, onclick }: {
		status: ProjectStatus;
		onclick?: (e: Event) => void;
	} = $props();

	const colors: Record<ProjectStatus, string> = {
		spark: 'bg-spark',
		active: 'bg-active',
		live: 'bg-live',
		parked: 'bg-parked',
		dead: 'bg-dead'
	};

	const labels: Record<ProjectStatus, string> = {
		spark: 'Spark',
		active: 'Active',
		live: 'Live',
		parked: 'Parked',
		dead: 'Dead'
	};
</script>

{#if onclick}
	<button
		onclick={(e) => { e.stopPropagation(); onclick?.(e); }}
		class="px-2 py-0.5 text-xs font-medium rounded-full text-white {colors[status]} hover:opacity-80 transition-opacity cursor-pointer"
		title="Click to cycle status"
	>{labels[status]}</button>
{:else}
	<span class="px-2 py-0.5 text-xs font-medium rounded-full text-white {colors[status]}">{labels[status]}</span>
{/if}
