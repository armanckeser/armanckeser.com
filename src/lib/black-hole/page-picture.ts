/** How dark the page is on its way down: shares of its height, and of black. */
export type Dusk = [at: number, dark: number][]

/**
 * Draws what is on screen of a post onto a canvas, so it can be fed to the
 * black hole. Browsers offer no way to photograph a page, so this repeats it:
 * the room, the sheet, its rule, and every letter where the browser put it.
 * It knows words on a sheet, not figures: a post with those needs more here.
 */
export function drawPage(
	post: HTMLElement,
	scrolledTo: number,
	{ width, height, dusk }: { width: number; height: number; dusk: Dusk }
) {
	const canvas = document.createElement("canvas")
	const density = Math.min(devicePixelRatio, 3)
	canvas.width = Math.round(width * density)
	canvas.height = Math.round(height * density)
	const pen = canvas.getContext("2d", { alpha: false })
	if (!pen) return null
	pen.scale(canvas.width / width, canvas.height / height)

	pen.fillStyle = getComputedStyle(
		post.closest(".room") ?? document.body
	).backgroundColor
	pen.fillRect(0, 0, width, height)
	// Places are measured where things are now and drawn where they are at `scrolledTo`.
	const shift = scrollY - scrolledTo
	pen.translate(0, shift)

	const masthead = post.querySelector(".masthead") ?? post
	const sheet = post.getBoundingClientRect()
	pen.fillStyle = getComputedStyle(masthead).backgroundColor
	pen.fillRect(sheet.x, sheet.y, sheet.width, sheet.height)

	const rule = getComputedStyle(masthead, "::after")
	const top = masthead.getBoundingClientRect()
	const padding = getComputedStyle(masthead)
	const tall = Number.parseFloat(rule.height)
	pen.fillStyle = rule.backgroundColor
	pen.fillRect(
		top.x + Number.parseFloat(padding.paddingLeft),
		top.bottom - Number.parseFloat(padding.paddingBottom) - tall,
		Number.parseFloat(rule.width),
		tall
	)

	const opening = post.querySelector(".prose-blog > p")
	const texts = document.createTreeWalker(post, NodeFilter.SHOW_TEXT)
	const range = document.createRange()
	let dropped = false
	let end = { x: width / 2, y: height / 2 }
	for (let node = texts.nextNode(); node; node = texts.nextNode()) {
		const parent = node.parentElement
		const letters = node.textContent ?? ""
		if (!parent || !letters.trim()) continue
		const plain = getComputedStyle(parent)
		for (let i = 0; i < letters.length; i++) {
			if (!letters[i].trim()) continue
			range.setStart(node, i)
			range.setEnd(node, i + 1)
			const box = range.getBoundingClientRect()
			if (!box.width) continue
			let style = plain
			if (!dropped && opening?.contains(node)) {
				style = getComputedStyle(opening, "::first-letter")
				dropped = true
			}
			pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
			pen.fillStyle = style.color
			const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } =
				pen.measureText("x")
			const baseline = box.y + (box.height + up - down) / 2
			pen.fillText(
				plain.textTransform === "uppercase"
					? letters[i].toUpperCase()
					: letters[i],
				box.x,
				baseline
			)
			if (parent.closest(".prose-blog"))
				end = {
					x: box.x + box.width / 2,
					y: baseline - Number.parseFloat(style.fontSize) * 0.06,
				}
		}
	}

	pen.translate(0, -shift)
	const dark = pen.createLinearGradient(0, 0, 0, height)
	for (const [at, share] of dusk)
		dark.addColorStop(at, `rgb(0 0 0 / ${share})`)
	pen.fillStyle = dark
	pen.fillRect(0, 0, width, height)
	return {
		canvas,
		/** The last full stop, as a share of the screen from its top left. */
		end: { x: end.x / width, y: (end.y + shift) / height },
	}
}
