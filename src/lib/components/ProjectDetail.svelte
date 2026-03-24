<script lang="ts">
	import { onMount } from 'svelte';
	import { api } from '$lib/api';
	import type { Project, Note } from '$lib/types';
	import StatusBadge from './StatusBadge.svelte';
	import NoteInput from './NoteInput.svelte';

	type NotesResponse = {
		notes: Note[];
		total: number;
		hasMore: boolean;
	};

	let { project, onclose, onkill, onrefresh }: {
		project: Project;
		onclose: () => void;
		onkill: () => void;
		onrefresh: () => Promise<void>;
	} = $props();

	let notes = $state<Note[]>([]);
	let total = $state(0);
	let hasMore = $state(false);
	let loadingMore = $state(false);

	// Project name editing
	let editingName = $state(false);
	let nameInput = $state('');
	let nameError = $state('');

	// Note expand/edit/delete
	let expandedNoteId = $state<string | null>(null);
	let editingNoteId = $state<string | null>(null);
	let editContent = $state('');

	const PAGE_SIZE = 5;

	onMount(() => {
		loadNotes();
	});

	async function loadNotes() {
		const res = await api.get<NotesResponse>(`/api/projects/${project.id}/notes?limit=${PAGE_SIZE}&offset=0`);
		notes = res.notes;
		total = res.total;
		hasMore = res.hasMore;
	}

	async function loadMore() {
		loadingMore = true;
		const res = await api.get<NotesResponse>(`/api/projects/${project.id}/notes?limit=${PAGE_SIZE}&offset=${notes.length}`);
		notes = [...notes, ...res.notes];
		hasMore = res.hasMore;
		loadingMore = false;
	}

	async function addNote(content: string) {
		await api.post(`/api/projects/${project.id}/notes`, { content });
		await loadNotes();
		await onrefresh();
	}

	// Project name editing
	function startEditName() {
		nameInput = project.name;
		nameError = '';
		editingName = true;
	}

	function cancelEditName() {
		editingName = false;
		nameError = '';
	}

	async function saveName() {
		const trimmed = nameInput.trim();
		if (!trimmed || trimmed === project.name) {
			cancelEditName();
			return;
		}
		try {
			await api.patch(`/api/projects/${project.id}`, { name: trimmed });
			await onrefresh();
			editingName = false;
			nameError = '';
		} catch {
			nameError = 'Name already exists';
		}
	}

	function handleNameKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') { e.preventDefault(); saveName(); }
		if (e.key === 'Escape') cancelEditName();
	}

	// Note interactions
	function toggleExpand(id: string) {
		if (editingNoteId === id) return;
		expandedNoteId = expandedNoteId === id ? null : id;
	}

	function startEditNote(note: Note) {
		editingNoteId = note.id;
		editContent = note.content;
		expandedNoteId = note.id;
	}

	function cancelEditNote() {
		editingNoteId = null;
		editContent = '';
	}

	async function saveNote(note: Note) {
		const trimmed = editContent.trim();
		if (!trimmed || trimmed === note.content) {
			cancelEditNote();
			return;
		}
		const updated = await api.patch<Note>(`/api/projects/${project.id}/notes/${note.id}`, { content: trimmed });
		notes = notes.map(n => n.id === note.id ? updated : n);
		cancelEditNote();
	}

	async function deleteNote(note: Note) {
		await api.delete(`/api/projects/${project.id}/notes/${note.id}`);
		notes = notes.filter(n => n.id !== note.id);
		total -= 1;
		if (expandedNoteId === note.id) expandedNoteId = null;
		await onrefresh();
	}

	function formatTime(ts: number): string {
		const d = new Date(ts);
		return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && !editingName && !editingNoteId) onclose();
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- Overlay -->
<div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
	<button onclick={onclose} class="absolute inset-0 bg-black/30 cursor-default"></button>

	<!-- Panel -->
	<div class="relative z-10 w-full sm:w-[480px] max-h-[90vh] sm:max-h-[85vh] bg-surface border border-border sm:rounded-xl rounded-t-xl overflow-hidden flex flex-col shadow-lg">
		<!-- Header -->
		<div class="flex items-center justify-between p-5 border-b border-border">
			<div class="min-w-0 flex-1">
				{#if editingName}
					<div>
						<input
							type="text"
							bind:value={nameInput}
							onkeydown={handleNameKeydown}
							onblur={saveName}
							class="text-lg font-semibold bg-transparent border-b border-text focus:outline-none w-full"
							autofocus
						/>
						{#if nameError}
							<p class="text-xs text-dead mt-1">{nameError}</p>
						{/if}
					</div>
				{:else}
					<button
						onclick={startEditName}
						class="text-lg font-semibold truncate text-left hover:opacity-70 transition-opacity w-full"
						title="Click to rename"
					>{project.name}</button>
				{/if}
				<div class="flex items-center gap-2 mt-1">
					<StatusBadge status={project.status} />
					<span class="text-sm text-text-muted">{total} note{total === 1 ? '' : 's'}</span>
				</div>
			</div>
			<div class="flex items-center gap-2 shrink-0 ml-4">
				<button
					onclick={onkill}
					class="text-xs px-2.5 py-1 text-text-muted hover:text-dead border border-border rounded-md hover:border-dead/30 transition-colors"
				>Kill</button>
				<button onclick={onclose} class="text-text-muted hover:text-text transition-colors p-1">
					<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
				</button>
			</div>
		</div>

		<!-- Note input -->
		<div class="p-5 border-b border-border">
			<NoteInput onsubmit={addNote} />
		</div>

		<!-- Notes list -->
		<div class="flex-1 overflow-y-auto p-5 space-y-3">
			{#if notes.length === 0}
				<p class="text-text-muted text-sm text-center py-6">No notes yet.</p>
			{:else}
				{#each notes as note (note.id)}
					{@const isExpanded = expandedNoteId === note.id}
					{@const isEditing = editingNoteId === note.id}
					<div class="text-sm pb-3 border-b border-border last:border-b-0">
						{#if isEditing}
							<!-- Edit mode -->
							<textarea
								bind:value={editContent}
								maxlength="500"
								rows="4"
								class="w-full px-3 py-2 bg-surface border border-border rounded-lg text-text focus:outline-none focus:border-text-muted text-sm resize-none"
							></textarea>
							<div class="flex items-center justify-between mt-1.5">
								<span class="text-xs text-text-muted">{editContent.length}/500</span>
								<div class="flex gap-2">
									<button
										onclick={cancelEditNote}
										class="text-xs text-text-muted hover:text-text transition-colors"
									>Cancel</button>
									<button
										onclick={() => saveNote(note)}
										class="text-xs px-2.5 py-1 bg-text text-surface rounded-md hover:opacity-80 transition-opacity"
									>Save</button>
								</div>
							</div>
						{:else}
							<!-- View mode -->
							<button
								onclick={() => toggleExpand(note.id)}
								class="w-full text-left"
							>
								<p class="text-text leading-relaxed {isExpanded ? '' : 'line-clamp-3'}">{note.content}</p>
							</button>
							<div class="flex items-center justify-between mt-1.5">
								<p class="text-xs text-text-muted">{formatTime(note.created_at)}</p>
								{#if isExpanded}
									<div class="flex gap-3">
										<button
											onclick={() => startEditNote(note)}
											class="text-xs text-text-muted hover:text-text transition-colors"
										>Edit</button>
										<button
											onclick={() => deleteNote(note)}
											class="text-xs text-text-muted hover:text-dead transition-colors"
										>Delete</button>
									</div>
								{/if}
							</div>
						{/if}
					</div>
				{/each}
				{#if hasMore}
					<button
						onclick={loadMore}
						disabled={loadingMore}
						class="w-full text-sm text-text-muted hover:text-text py-2 transition-colors"
					>
						{loadingMore ? 'Loading...' : 'Show more'}
					</button>
				{/if}
			{/if}
		</div>
	</div>
</div>
