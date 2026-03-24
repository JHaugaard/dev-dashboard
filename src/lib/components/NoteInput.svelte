<script lang="ts">
	let { onsubmit }: {
		onsubmit: (content: string) => Promise<void>;
	} = $props();

	let value = $state('');
	let submitting = $state(false);

	async function handleSubmit() {
		if (!value.trim() || submitting) return;
		submitting = true;
		await onsubmit(value.trim());
		value = '';
		submitting = false;
	}
</script>

<form onsubmit={(e) => { e.preventDefault(); handleSubmit(); }} class="flex gap-2">
	<div class="flex-1 relative">
		<textarea
			bind:value
			placeholder="Quick note..."
			maxlength="500"
			rows="2"
			class="w-full px-3 py-2 bg-surface border border-border rounded-lg text-text placeholder-text-muted focus:outline-none focus:border-text-muted text-sm resize-none"
		></textarea>
		<span class="absolute bottom-2 right-2 text-xs text-text-muted">{value.length}/500</span>
	</div>
	<button
		type="submit"
		disabled={submitting || !value.trim()}
		class="self-end px-4 py-2 bg-text text-surface rounded-lg text-sm font-medium hover:opacity-80 transition-opacity disabled:opacity-30"
	>Add</button>
</form>
