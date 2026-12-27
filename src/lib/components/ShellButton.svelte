<!-- The command line in the header. Pressing it (or / or Cmd/Ctrl+K) opens the terminal. -->
<script lang="ts">
import type { Component } from "svelte"

let open = $state(false)
let starting = $state(false)
let Terminal = $state<Component<{ open?: boolean }>>()

const load = async () => {
	Terminal ??= (await import("./TerminalDrawer.svelte")).default
}

async function show() {
	starting = true
	try {
		await load()
		open = true
	} finally {
		starting = false
	}
}

// "/" or Cmd/Ctrl+K from anywhere on the page, unless you're already typing somewhere.
function onkeydown(e: KeyboardEvent) {
	const target = e.target as HTMLElement
	if (
		target.isContentEditable ||
		/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
	)
		return
	const plain = !e.metaKey && !e.ctrlKey && !e.altKey
	if (
		!(e.key === "/" && plain) &&
		!(e.key === "k" && (e.metaKey || e.ctrlKey))
	)
		return
	e.preventDefault()
	show()
}
</script>

<svelte:window {onkeydown} />

<button
  type="button"
  class="flex h-full min-w-11 items-center justify-center gap-2 font-mono text-sm text-muted-foreground hover:text-foreground sm:w-full sm:justify-start"
  aria-label="Open the terminal"
  aria-haspopup="dialog"
  aria-expanded={open}
  aria-keyshortcuts="/ Control+K Meta+K"
  onclick={show}
  onpointerenter={load}
  onfocus={load}
>
  <span class="text-blue-600 dark:text-blue-400" aria-hidden="true">❯<span class="sm:hidden">_</span></span>
  <span class="hidden truncate sm:inline">{starting ? "starting…" : "type a command…"}</span>
  <kbd class="ml-auto hidden rounded border border-border px-1.5 text-xs sm:inline">/</kbd>
</button>

{#if Terminal}
  <Terminal bind:open />
{/if}
