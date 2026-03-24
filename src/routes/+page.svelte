<script lang="ts">
	import { onMount } from 'svelte';
	import { getToken, setToken, api } from '$lib/api';
	import type { Project } from '$lib/types';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import ProjectDetail from '$lib/components/ProjectDetail.svelte';

	let authed = $state(false);
	let tokenInput = $state('');
	let authError = $state('');
	let projects = $state<Project[]>([]);
	let deadProjects = $state<Project[]>([]);
	let showDead = $state(false);
	let newName = $state('');
	let creating = $state(false);
	let createError = $state('');
	let loading = $state(true);
	let selectedId = $state<string | null>(null);

	onMount(async () => {
		if (getToken()) {
			try {
				await api.get('/api/auth/check');
				authed = true;
				await loadProjects();
			} catch {
				authed = false;
			}
		}
		loading = false;
	});

	async function login() {
		authError = '';
		try {
			setToken(tokenInput);
			await api.get('/api/auth/check');
			authed = true;
			await loadProjects();
		} catch {
			authError = 'Invalid token';
			setToken('');
		}
	}

	async function loadProjects() {
		projects = await api.get<Project[]>('/api/projects');
		if (showDead) {
			deadProjects = await api.get<Project[]>('/api/projects/dead');
		}
	}

	async function loadDead() {
		showDead = !showDead;
		if (showDead) {
			deadProjects = await api.get<Project[]>('/api/projects/dead');
		}
	}

	async function createProject() {
		if (!newName.trim()) return;
		creating = true;
		createError = '';
		try {
			await api.post('/api/projects', { name: newName.trim() });
			newName = '';
			await loadProjects();
		} catch (e: any) {
			createError = e.message;
		}
		creating = false;
	}

	async function cycleStatus(id: string, e: Event) {
		e.stopPropagation();
		await api.patch(`/api/projects/${id}/cycle`);
		await loadProjects();
	}

	async function killProject(id: string) {
		await api.patch(`/api/projects/${id}/kill`);
		await loadProjects();
	}

	async function resurrectProject(id: string) {
		await api.patch(`/api/projects/${id}/resurrect`);
		if (showDead) deadProjects = await api.get<Project[]>('/api/projects/dead');
		await loadProjects();
	}

	async function dismissProject(id: string) {
		await api.delete(`/api/projects/${id}/dismiss`);
		deadProjects = await api.get<Project[]>('/api/projects/dead');
	}

	function formatDate(ts: number): string {
		return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	}

	function groupProjects(list: Project[]): Record<string, Project[]> {
		const groups: Record<string, Project[]> = { active: [], spark: [], live: [], parked: [] };
		for (const p of list) {
			if (groups[p.status]) groups[p.status].push(p);
		}
		return groups;
	}

	const statusLabels: Record<string, string> = {
		active: 'Active',
		spark: 'Spark',
		live: 'Live',
		parked: 'Parked'
	};

	let selected = $derived(projects.find(p => p.id === selectedId));
</script>

{#if loading}
	<div class="flex items-center justify-center min-h-screen">
		<p class="text-text-muted">Loading...</p>
	</div>
{:else if !authed}
	<!-- Login -->
	<div class="flex items-center justify-center min-h-screen px-4">
		<div class="w-full max-w-sm space-y-6">
			<div class="text-center">
				<h1 class="text-2xl font-semibold">dev dashboard</h1>
				<p class="text-sm text-text-muted mt-1">Enter your token to continue</p>
			</div>
			<form onsubmit={(e) => { e.preventDefault(); login(); }} class="space-y-3">
				<input
					type="password"
					bind:value={tokenInput}
					placeholder="Bearer token"
					class="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-lg text-text placeholder-text-muted focus:outline-none focus:border-text-muted"
				/>
				{#if authError}
					<p class="text-dead text-sm">{authError}</p>
				{/if}
				<button type="submit" class="w-full py-2.5 bg-text text-surface rounded-lg font-medium hover:opacity-80 transition-opacity">
					Log in
				</button>
			</form>
		</div>
	</div>
{:else}
	<!-- Board -->
	<div class="max-w-2xl mx-auto px-4 py-8">
		<div class="flex items-center justify-between mb-8">
			<h1 class="text-xl font-semibold">dev dashboard</h1>
		</div>

		<!-- New project -->
		<form onsubmit={(e) => { e.preventDefault(); createProject(); }} class="flex gap-2 mb-8">
			<input
				type="text"
				bind:value={newName}
				placeholder="New project..."
				maxlength="120"
				class="flex-1 px-3 py-2.5 bg-surface-raised border border-border rounded-lg text-text placeholder-text-muted focus:outline-none focus:border-text-muted"
			/>
			<button
				type="submit"
				disabled={creating || !newName.trim()}
				class="px-4 py-2.5 bg-text text-surface rounded-lg font-medium hover:opacity-80 transition-opacity disabled:opacity-30"
			>+</button>
		</form>
		{#if createError}
			<p class="text-dead text-sm mb-4 -mt-6">{createError}</p>
		{/if}

		<!-- Project cards by status group -->
		{#if projects.length > 0}
			{@const grouped = groupProjects(projects)}
			{#each ['active', 'spark', 'live', 'parked'] as status}
				{#if grouped[status].length > 0}
					<div class="mb-8">
						<h2 class="text-xs font-medium text-text-muted uppercase tracking-wider mb-3 px-1">{statusLabels[status]}</h2>
						<div class="space-y-1">
							{#each grouped[status] as project (project.id)}
								<button
									onclick={() => selectedId = project.id}
									class="w-full text-left px-4 py-3.5 rounded-lg hover:bg-surface-raised transition-colors cursor-pointer"
								>
									<div class="flex items-center justify-between">
										<div class="flex items-center gap-3 min-w-0">
											<StatusBadge {status} onclick={(e) => cycleStatus(project.id, e)} />
											<span class="font-medium truncate">{project.name}</span>
										</div>
										<div class="flex items-center gap-3 shrink-0 text-text-muted">
											{#if project.note_count > 0}
												<span class="text-xs">{project.note_count} note{project.note_count === 1 ? '' : 's'}</span>
											{/if}
											<span class="text-xs">{formatDate(project.created_at)}</span>
										</div>
									</div>
								</button>
							{/each}
						</div>
					</div>
				{/if}
			{/each}
		{/if}

		{#if projects.length === 0}
			<p class="text-text-muted text-center py-12">No projects yet. Add one above.</p>
		{/if}

		<!-- Dead projects toggle -->
		<div class="mt-4 pt-4">
			<button onclick={loadDead} class="text-xs text-text-muted hover:text-text transition-colors">
				{showDead ? 'Hide dead projects' : 'Show dead projects'}
			</button>
		</div>

		{#if showDead}
			<div class="mt-4">
				{#if deadProjects.length === 0}
					<p class="text-text-muted text-sm">No dead projects.</p>
				{:else}
					<div class="space-y-1">
						{#each deadProjects as project (project.id)}
							<div class="flex items-center justify-between px-4 py-3 rounded-lg opacity-50">
								<div class="flex items-center gap-3 min-w-0">
									<StatusBadge status="dead" />
									<span class="truncate">{project.name}</span>
								</div>
								<div class="flex gap-1 shrink-0">
									<button
										onclick={() => resurrectProject(project.id)}
										class="text-xs px-2.5 py-1 text-text-muted hover:text-active border border-border rounded-md hover:border-active/30 transition-colors"
									>Resurrect</button>
									<button
										onclick={() => dismissProject(project.id)}
										class="text-xs px-2.5 py-1 text-text-muted hover:text-dead border border-border rounded-md hover:border-dead/30 transition-colors"
									>Dismiss</button>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	</div>

	<!-- Detail overlay -->
	{#if selected}
		<ProjectDetail
			project={selected}
			onclose={() => { selectedId = null; }}
			onkill={async () => { await killProject(selected.id); selectedId = null; }}
			onrefresh={loadProjects}
		/>
	{/if}
{/if}
