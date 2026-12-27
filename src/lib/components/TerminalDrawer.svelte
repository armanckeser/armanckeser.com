<!-- The terminal itself: a drawer that drops from the top over the page. Loaded
     on first use (see ShellButton), because a shell is a lot to send to everyone. -->
<script lang="ts">
import "@wterm/dom/css"
import { goto } from "$app/navigation"
import { page } from "$app/state"
import { getPosts } from "$lib/posts"
import { type Host, type Site, SiteShell } from "$lib/terminal/shell"
import {
	Drawer,
	DrawerBackdrop,
	DrawerClose,
	DrawerContent,
	DrawerTitle,
} from "@ui-sdk/svelte/drawer"
import { WTerm } from "@wterm/dom"
import { toggleMode } from "mode-watcher"

let { open = $bindable(false) }: { open?: boolean } = $props()

let term = $state<WTerm>()
let shell: SiteShell | undefined
let failed = $state(false)

const sources = import.meta.glob<string>("/src/content/writing/*.svx", {
	query: "?raw",
	import: "default",
})

/** A list from one of the prerendered endpoints; empty when it can't be read. */
const list = <T>(path: string): Promise<T[]> =>
	fetch(path)
		.then(r => r.json())
		.then(d => (Array.isArray(d) ? d : []))
		.catch(() => [])

const host: Host = {
	close: () => {
		open = false
	},
	navigate: href => {
		goto(href, { keepFocus: true })
	},
	openExternal: href => {
		window.open(href, "_blank", "noopener")
	},
	toggleTheme: toggleMode,
}

async function start(terminal: WTerm) {
	const site: Site = {
		posts: getPosts().map(p => ({
			slug: p.slug.split("/").pop() ?? p.slug,
			title: p.title,
			path: p.slug,
		})),
		projects: await list("/api/projects"),
		source: slug => sources[`/src/content/writing/${slug}.svx`](),
		films: () => list("/api/films"),
		books: () => list("/api/books"),
	}
	const dir = page.url.pathname.startsWith("/writing") ? "writing" : ""
	const session = new SiteShell(site, host, location.origin, dir)
	await terminal.init()
	await session.attach(data => terminal.write(data))
	shell = session
	term = terminal
}

function terminal(node: HTMLElement) {
	const terminal = new WTerm(node, {
		cursorBlink: true,
		announceOutput: true,
		onData: data => shell?.input(data),
	})
	start(terminal).catch(error => {
		console.error("[Terminal]", error)
		failed = true
	})
	return () => terminal.destroy()
}

// Whichever comes last, the drawer opening or the shell being ready.
$effect(() => {
	if (open) term?.focus()
})

/** The emulator only follows links with Ctrl or Cmd held; here a plain click or tap will do. */
function followLink(e: MouseEvent) {
	const link = (e.target as Element).closest("a")
	if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return
	if (!getSelection()?.isCollapsed) return
	e.preventDefault()
	e.stopPropagation()
	const url = new URL(link.href)
	if (url.origin !== location.origin) return host.openExternal(url.href)
	host.close()
	host.navigate(url.pathname + url.hash)
}

// A phone's keyboard has none of these.
const keys = [
	["tab", "Complete", "\t"],
	["↑", "Previous command", "\x1b[A"],
	["↓", "Next command", "\x1b[B"],
	["^C", "Cancel", "\x03"],
]
</script>

<Drawer bind:open side="top">
	<DrawerBackdrop class="terminal-backdrop" />
	<DrawerContent
		class="terminal-drawer"
		keepMounted
		initialFocus={() => term?.element.querySelector("textarea") ?? null}
	>
		<DrawerTitle class="sr-only">Terminal</DrawerTitle>
		{#if failed}
			<p class="p-4 font-mono text-sm">The terminal could not start. Reload the page to try again.</p>
		{/if}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div
			class="screen"
			aria-label="Command line. Type help for commands."
			data-drawer-no-drag
			{@attach terminal}
			onclickcapture={followLink}
		></div>
		<div class="flex items-center gap-1 border-t px-2 font-mono text-xs text-muted-foreground">
			{#each keys as [label, name, data] (label)}
				<!-- Cancelled so the press doesn't take focus and drop the phone's keyboard. -->
				<button
					type="button"
					class="touch-key"
					aria-label={name}
					onpointerdown={e => e.preventDefault()}
					onmousedown={e => e.preventDefault()}
					onclick={() => shell?.input(data)}
				>{label}</button>
			{/each}
			<DrawerClose class="ml-auto min-h-11 px-3 hover:text-accent">close <kbd class="esc">esc</kbd></DrawerClose>
		</div>
	</DrawerContent>
</Drawer>

<style>
	:global(.terminal-backdrop) {
		background: rgb(0 0 0 / 0.35);
	}

	:global(.terminal-drawer) {
		display: flex;
		flex-direction: column;
		width: 100%;
		height: min(30rem, 70dvh);
		border-bottom: 1px solid hsl(var(--border));
		background: hsl(var(--background));
		color: hsl(var(--foreground));
	}

	/* The room's own colours. The ANSI ones lean toward the text colour, which
	   keeps them readable on light and dark rooms alike. */
	.screen:global(.wterm) {
		--ansi: hsl(var(--foreground)) 30%;
		--term-bg: transparent;
		--term-fg: hsl(var(--foreground));
		--term-cursor: hsl(var(--accent));
		--term-color-1: color-mix(in oklab, #e5484d, var(--ansi));
		--term-color-2: hsl(var(--accent));
		--term-color-3: color-mix(in oklab, #d9a520, var(--ansi));
		--term-color-4: color-mix(in oklab, #3b82f6, var(--ansi));
		--term-color-5: color-mix(in oklab, #b25fd0, var(--ansi));
		--term-color-6: color-mix(in oklab, #14a3a3, var(--ansi));
		--term-color-8: hsl(var(--muted-foreground));
		--term-font-family: theme("fontFamily.mono");
		flex: 1;
		min-height: 0;
		border-radius: 0;
		box-shadow: none;
	}

	.touch-key {
		display: none;
		min-width: 2.75rem;
		min-height: 2.75rem;
	}

	.esc {
		margin-left: 0.25rem;
		border: 1px solid hsl(var(--border));
		border-radius: 0.25rem;
		padding-inline: 0.375rem;
	}

	@media (pointer: coarse) {
		/* Below 16px, iOS zooms the page when the terminal takes focus. */
		.screen:global(.wterm) {
			--term-font-size: 16px;
		}

		.touch-key {
			display: block;
		}

		.esc {
			display: none;
		}
	}
</style>
