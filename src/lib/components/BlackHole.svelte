<!-- The end of a post with `ending: black-hole`: keep scrolling and the last full
     stop becomes a black hole that eats the page. Scrolling back undoes it. -->
<script lang="ts">
import { type Dusk, drawPage } from "$lib/black-hole/page-picture"
import { createRenderer } from "$lib/black-hole/renderer"
import { onMount } from "svelte"

let track: HTMLElement
let layer: HTMLElement
let canvas: HTMLCanvasElement
let cue: HTMLElement
let dusk = $state<Dusk>([])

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
		// A phone's screen grows as its bars slide away. The picture is made for the
		// tall one, and what has to be seen at first fits in the short one.
		const tall = layer.clientHeight
		const short = cue.clientHeight
		start = Math.max(0, Math.round(bottom - short * 0.72))
		end = root.scrollHeight - tall
		dusk = nightfall((bottom - start) / tall, short / tall)
		stale = true
	}

	/** Barely darker by the end of the words, then black by the bottom of the screen. */
	function nightfall(words: number, floor: number): Dusk {
		const steps = Array.from({ length: 17 }, (_, i) => i / 16)
		return steps.map(step => {
			const at = step * floor
			const fall = Math.max(0, (at - words) / (floor - words))
			const dark = 0.1 * Math.min(1, at / words) ** 2
			return [at, dark + (1 - dark) * fall * fall * (3 - 2 * fall)]
		})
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

		cue.style.opacity = String(Math.max(0, 1 - shown * 30))
		cue.style.display = shown > 0.04 ? "none" : ""

		if (stale && post) {
			stale = false
			const { clientWidth: width, clientHeight: height } = layer
			const picture = drawPage(post, start, { width, height, dusk })
			if (picture) {
				renderer?.setPage(picture.canvas, picture.end)
				cue.style.setProperty("--x", `${picture.end.x * width}px`)
				cue.style.setProperty("--y", `${picture.end.y * height}px`)
			}
		}
		if (on && renderer) {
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
	<div
		class="dusk"
		class:fallen={dusk.length > 0}
		style:background="linear-gradient({dusk.map(([at, dark]) => `rgb(0 0 0 / ${dark}) ${at * 100}%`).join()})"
	></div>
	<canvas bind:this={canvas}></canvas>
	<!-- A spark drops from the last full stop, and something below answers it. -->
	<div class="cue" bind:this={cue}>
		<div class="horizon"></div>
		<div class="spark"></div>
	</div>
</div>

<style>
	.track {
		height: 540vh;
	}

	/* Under the header, which fades out on its own. */
	.layer {
		position: fixed;
		inset: 0;
		z-index: 45;
		height: 100vh;
		background: #000;
		visibility: hidden;
		pointer-events: none;
	}

	/* Both show while the layer itself is still hidden, over the page. The canvas
	   has the dusk in its picture, and covers this one. */
	.dusk,
	.cue {
		position: absolute;
		inset: 0;
		visibility: visible;
	}

	.dusk {
		opacity: 0;
		transition: opacity 900ms ease-out;
	}

	.dusk.fallen {
		opacity: 1;
	}

	/* As tall as the screen with a phone's bars showing, so its floor is in view. */
	.cue {
		height: 100svh;
		overflow: hidden;
	}

	.horizon {
		position: absolute;
		bottom: 0;
		left: 50%;
		width: max(130%, 30rem);
		height: 5.5rem;
		background: radial-gradient(
			50% 100% at 50% 100%,
			rgb(255 178 112 / 0.5),
			rgb(214 112 46 / 0.2) 40%,
			transparent 75%
		);
		opacity: 0.35;
		transform: translateX(-50%);
		animation: answer 5s linear 900ms infinite;
	}

	.horizon::after {
		content: "";
		position: absolute;
		inset: auto 20% 0;
		height: 2px;
		background: radial-gradient(closest-side, #fff1dd, transparent);
	}

	.spark {
		position: absolute;
		top: var(--y);
		left: var(--x);
		width: 4px;
		height: 3.5rem;
		margin: calc(-3.5rem + 2px) 0 0 -2px;
		border-radius: 2px;
		background: linear-gradient(transparent, hsl(var(--accent)) 94%, #ffe2c2);
		opacity: 0;
		transform-origin: bottom;
		animation: drop 5s linear 900ms infinite;
	}

	/* Glows on the full stop, lets go, and falls faster and faster. */
	@keyframes drop {
		0% {
			opacity: 0;
			transform: scaleY(0.1);
		}
		8% {
			opacity: 1;
			transform: scaleY(0.1);
			animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45);
		}
		30% {
			opacity: 1;
			transform: translateY(calc(100svh - var(--y)));
		}
		31%,
		100% {
			opacity: 0;
			transform: translateY(calc(100svh - var(--y)));
		}
	}

	@keyframes answer {
		0%,
		29%,
		100% {
			opacity: 0.35;
		}
		32% {
			opacity: 1;
		}
		35% {
			opacity: 0.65;
		}
		38% {
			opacity: 0.9;
		}
		70% {
			opacity: 0.4;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.horizon,
		.spark {
			animation: none;
		}
	}

	canvas {
		position: relative;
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

	/* The strip beside the page goes dark with it. */
	:global(html:has(.layer) body::-webkit-scrollbar-track) {
		background: linear-gradient(hsl(var(--background)) 50%, #000);
	}

	:global(html[data-dark-ending] body::-webkit-scrollbar-track) {
		background: #000;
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
