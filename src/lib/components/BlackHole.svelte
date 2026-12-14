<!-- The end of a post with `ending: black-hole`: keep scrolling and the last full
     stop becomes a black hole that eats the page. Scrolling back undoes it. -->
<script lang="ts">
import { drawPage } from "$lib/black-hole/page-picture"
import { createRenderer } from "$lib/black-hole/renderer"
import { onMount } from "svelte"

let track: HTMLElement
let layer: HTMLElement
let canvas: HTMLCanvasElement

onMount(() => {
	const root = document.documentElement
	const post = document.querySelector<HTMLElement>(".post")
	const header = document.querySelector<HTMLElement>(".site-header")
	const still = matchMedia("(prefers-reduced-motion: reduce)")
	let renderer: ReturnType<typeof createRenderer> = null
	try {
		renderer = createRenderer(canvas)
	} catch (error) {
		// The page still goes dark, only without the hole.
		console.error(error)
	}

	// Where the page stops scrolling and starts being eaten, in pixels scrolled.
	let start = 0
	let end = 1
	let stale = true
	let shown = 0
	let time = 40
	let last = 0
	let slow = 0
	let frame = 0

	function measure() {
		const prose = post?.querySelector(".prose-blog") ?? track
		const bottom = prose.getBoundingClientRect().bottom + scrollY
		start = Math.max(0, Math.round(bottom - innerHeight * 0.72))
		end = root.scrollHeight - innerHeight
		stale = true
	}

	function draw(now: number) {
		frame = 0
		const passed = now - last
		last = now
		const step = Math.min(passed, 50) / 1000
		const target = Math.min(
			1,
			Math.max(0, (scrollY - start) / (end - start))
		)
		// Follows the scroll a moment behind, so a mouse wheel's jumps become a glide.
		if (still.matches || Math.abs(target - shown) < 0.0002) shown = target
		else shown += (target - shown) * (1 - Math.exp(-step * 3.5))

		const on = shown > 0
		layer.style.visibility = on ? "visible" : "hidden"
		// Already scrolled back past the start: let go of the page as it moves on.
		layer.style.transform = `translateY(${Math.max(0, start - scrollY)}px)`
		if (header) header.style.opacity = String(Math.max(0, 1 - shown * 14))
		root.toggleAttribute("data-dark-ending", shown > 0.08)

		if (on && renderer) {
			if (stale && post) {
				const picture = drawPage(post, start)
				if (picture) renderer.setPage(picture.canvas, picture.end)
				stale = false
			}
			if (!still.matches) time += step
			renderer.draw(shown, time)
			// A screen that can't keep up gets fewer pixels rather than fewer frames.
			slow =
				passed > 24 && passed < 250 ? slow + 1 : Math.max(0, slow - 0.5)
			if (slow > 14)
				slow = renderer.lighten() ? 0 : Number.NEGATIVE_INFINITY
		}
		if (shown !== target || (on && !still.matches)) wake()
	}

	function wake() {
		frame ||= requestAnimationFrame(draw)
	}

	function changed() {
		measure()
		wake()
	}

	const resized = new ResizeObserver(changed)
	resized.observe(document.body)
	resized.observe(layer)
	const themed = new MutationObserver(changed)
	themed.observe(root, { attributeFilter: ["class"] })
	document.fonts.ready.then(changed)
	addEventListener("scroll", wake, { passive: true })

	return () => {
		cancelAnimationFrame(frame)
		resized.disconnect()
		themed.disconnect()
		removeEventListener("scroll", wake)
		header?.style.removeProperty("opacity")
		root.removeAttribute("data-dark-ending")
		renderer?.destroy()
	}
})
</script>

<div class="track" bind:this={track}></div>
<div class="layer" bind:this={layer} role="img" aria-label="A black hole turning slowly in a dark sky">
	<canvas bind:this={canvas}></canvas>
</div>

<style>
	.track {
		height: 600vh;
	}

	/* Under the header, which fades out on its own. */
	.layer {
		position: fixed;
		inset: 0;
		z-index: 45;
		height: 100vh;
		background: #000;
		visibility: hidden;
	}

	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}

	:global(html:has(.layer) footer) {
		display: none;
	}

	:global(html[data-dark-ending] .site-header) {
		visibility: hidden;
	}

	/* No lit pixels left: not the scrollbar, not the cursor, not an over-scroll. */
	:global(html[data-dark-ending]),
	:global(html[data-dark-ending] body) {
		background: #000;
		cursor: none;
	}

	:global(html[data-dark-ending] body::-webkit-scrollbar-thumb) {
		background: transparent;
	}

	/* Only here: in Chrome and Safari it would also change the scrollbar's width,
	   and the page would shift under its own picture. */
	@supports not selector(::-webkit-scrollbar) {
		:global(html[data-dark-ending]) {
			scrollbar-color: #000 #000;
		}
	}
</style>
