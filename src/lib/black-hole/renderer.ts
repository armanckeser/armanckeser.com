import { blur, develop, scene, vertex } from "./shaders"

/** How far the camera stands from the hole, in the full-grown hole's radii. */
const DISTANCE = 27
/** Sizes of the picture's blurred copies, as halvings of the full one. */
const BLURS = 7
/** The most pixels to follow light for: the page in full, the gas in fewer. */
const PAGE_PIXELS = 3840 * 2160
const GAS_PIXELS = 2560 * 1440
const TOUCH_GAS_PIXELS = 1_000_000

type Target = {
	texture: WebGLTexture
	frame: WebGLFramebuffer
	width: number
	height: number
}
type Values = Record<string, number | [number, number]>

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Gentle at both ends, with no start or stop to notice. */
const ease = (value: number, from: number, to: number) => {
	const t = clamp((value - from) / (to - from))
	return t * t * t * (t * (6 * t - 15) + 10)
}

/** Noise that tiles in every direction: three sizes of soft lumps, as bytes. */
function lumps(size: number) {
	const out = new Float32Array(size ** 3)
	let seed = 7
	const random = () => {
		seed = (seed * 16807) % 2147483647
		return seed / 2147483647
	}
	for (const [cells, weight] of [
		[8, 0.55],
		[16, 0.3],
		[32, 0.15],
	]) {
		const grid = Float32Array.from({ length: cells ** 3 }, random)
		const steps = Array.from({ length: size }, (_, i) => {
			const at = (i / size) * cells
			const a = Math.floor(at)
			const t = at - a
			return { a, b: (a + 1) % cells, t: t * t * (3 - 2 * t) }
		})
		let i = 0
		for (const z of steps)
			for (const y of steps)
				for (const x of steps) {
					const row = (j: number, k: number) => {
						const start = (k * cells + j) * cells
						return mix(grid[start + x.a], grid[start + x.b], x.t)
					}
					out[i++] +=
						weight *
						mix(
							mix(row(y.a, z.a), row(y.b, z.a), y.t),
							mix(row(y.a, z.b), row(y.b, z.b), y.t),
							z.t
						)
				}
	}
	// Averaging pulls everything to the middle; spread it out again.
	return Uint8Array.from(out, v => 255 * clamp((v - 0.5) * 1.9 + 0.5))
}

/** Draws the hole on a canvas. Null where the browser can't. */
export function createRenderer(canvas: HTMLCanvasElement) {
	const context = canvas.getContext("webgl2", {
		alpha: false,
		antialias: false,
		depth: false,
		powerPreference: "high-performance",
	})
	if (
		!context ||
		!(
			context.getExtension("EXT_color_buffer_float") ||
			context.getExtension("EXT_color_buffer_half_float")
		)
	)
		return null
	const gl = context

	function program(source: string) {
		const made = gl.createProgram()
		for (const [type, text] of [
			[gl.VERTEX_SHADER, vertex],
			[gl.FRAGMENT_SHADER, source],
		] as const) {
			const shader = gl.createShader(type) as WebGLShader
			gl.shaderSource(shader, text)
			gl.compileShader(shader)
			gl.attachShader(made, shader)
		}
		gl.linkProgram(made)
		if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
			const logs = gl
				.getAttachedShaders(made)
				?.map(shader => gl.getShaderInfoLog(shader))
			throw new Error(`Black hole shader: ${logs?.join("\n")}`)
		}
		const places = new Map<string, WebGLUniformLocation | null>()
		return {
			use: () => gl.useProgram(made),
			at(name: string) {
				if (!places.has(name))
					places.set(name, gl.getUniformLocation(made, name))
				return places.get(name) ?? null
			},
		}
	}

	const programs = {
		scene: program(scene),
		blur: program(blur),
		develop: program(develop),
	}
	gl.bindVertexArray(gl.createVertexArray())

	const noise = gl.createTexture()
	gl.bindTexture(gl.TEXTURE_3D, noise)
	gl.texImage3D(
		gl.TEXTURE_3D,
		0,
		gl.R8,
		64,
		64,
		64,
		0,
		gl.RED,
		gl.UNSIGNED_BYTE,
		lumps(64)
	)
	gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)

	const page = gl.createTexture()
	let hole = { x: 0.5, y: 0.5 }

	function smooth(shrunk: number) {
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, shrunk)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
	}

	function target(width: number, height: number): Target {
		const texture = gl.createTexture()
		gl.bindTexture(gl.TEXTURE_2D, texture)
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height)
		smooth(gl.LINEAR)
		const frame = gl.createFramebuffer()
		gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
		gl.framebufferTexture2D(
			gl.FRAMEBUFFER,
			gl.COLOR_ATTACHMENT0,
			gl.TEXTURE_2D,
			texture,
			0
		)
		return { texture, frame, width, height }
	}

	let picture: Target | undefined
	let blurs: Target[] = []
	let quality = 1
	let frames = 0
	let before = -1

	function free() {
		for (const t of [picture, ...blurs]) {
			if (!t) continue
			gl.deleteTexture(t.texture)
			gl.deleteFramebuffer(t.frame)
		}
		picture = undefined
		blurs = []
	}

	const touch = matchMedia("(pointer: coarse)").matches

	function resize(gas: boolean) {
		const full = [canvas.clientWidth, canvas.clientHeight].map(side =>
			Math.max(1, Math.round(side * devicePixelRatio))
		)
		if (canvas.width !== full[0]) canvas.width = full[0]
		if (canvas.height !== full[1]) canvas.height = full[1]
		const most = gas
			? (touch ? TOUCH_GAS_PIXELS : GAS_PIXELS) * quality
			: PAGE_PIXELS
		const scale = Math.min(1, Math.sqrt(most / (full[0] * full[1])))
		const width = Math.round(full[0] * scale)
		const height = Math.round(full[1] * scale)
		if (picture?.width === width && picture.height === height) return
		free()
		picture = target(width, height)
		before = -1
		for (let i = 1; i <= BLURS; i++)
			blurs.push(
				target(Math.max(1, width >> i), Math.max(1, height >> i))
			)
	}

	function pass(
		{ use, at }: ReturnType<typeof program>,
		to: Target | null,
		images: Record<string, WebGLTexture>,
		values: Values = {}
	) {
		use()
		const { width, height } = to ?? canvas
		gl.bindFramebuffer(gl.FRAMEBUFFER, to?.frame ?? null)
		gl.viewport(0, 0, width, height)
		gl.uniform2f(at("uSize"), width, height)
		Object.entries(images).forEach(([name, image], unit) => {
			gl.activeTexture(gl.TEXTURE0 + unit)
			gl.bindTexture(
				image === noise ? gl.TEXTURE_3D : gl.TEXTURE_2D,
				image
			)
			gl.uniform1i(at(name), unit)
		})
		for (const [name, value] of Object.entries(values))
			if (typeof value === "number") gl.uniform1f(at(name), value)
			else gl.uniform2f(at(name), ...value)
		gl.drawArrays(gl.TRIANGLES, 0, 3)
	}

	return {
		/** The page to eat, and the point on it to start from. */
		setPage(source: HTMLCanvasElement, start: { x: number; y: number }) {
			hole = start
			gl.activeTexture(gl.TEXTURE0)
			gl.bindTexture(gl.TEXTURE_2D, page)
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RGBA,
				gl.RGBA,
				gl.UNSIGNED_BYTE,
				source
			)
			gl.generateMipmap(gl.TEXTURE_2D)
			smooth(gl.LINEAR_MIPMAP_LINEAR)
		},
		/** Follows fewer pixels from now on. False once there are none to spare. */
		lighten() {
			if (quality < 0.4) return false
			quality *= 0.7
			return true
		},
		/** `progress` is the whole shot, from the untouched page (0) to the hole (1). */
		draw(progress: number, time: number) {
			const gas = ease(progress, 0.2, 1)
			resize(gas > 0)
			if (!picture) return
			const aspect = canvas.width / canvas.height
			const upright = ease(1.2 - aspect, 0, 0.6)
			const down = ease(progress, 0.2, 0.98)
			const centred = ease(progress, 0.1, 0.8)

			// Grows by the same share with every stretch of scroll, from a full stop.
			const grown = Math.sin((Math.PI / 2) * clamp(progress / 0.92))
			const mass = 0.006 * (1 / 0.006) ** grown

			// The page is as tall as the view of it from straight above.
			const zoom = mix(0.62, 0.92, upright)
			const tall = DISTANCE * zoom
			const reach = Math.hypot(
				Math.max(hole.x, 1 - hole.x) * tall * aspect,
				Math.max(hole.y, 1 - hole.y) * tall
			)
			const eaten = clamp(progress / 0.85) ** 2

			// Each frame lands on top of the ones before it, lightly once the scroll
			// has settled, but not while it moves, or the stars would smear like rain.
			const moved = before < 0 ? 1 : Math.abs(progress - before) * 1500
			before = progress
			frames++
			gl.enable(gl.BLEND)
			gl.blendColor(0, 0, 0, gas > 0 ? clamp(0.14 + moved) : 1)
			gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
			pass(
				programs.scene,
				picture,
				{ uPage: page, uNoise: noise },
				{
					uCenter: [
						mix(hole.x, 0.5, centred),
						mix(1 - hole.y, 0.5, centred),
					],
					// Once down, the camera keeps drifting, so the depth stays visible.
					uDistance:
						DISTANCE * (1 - 0.02 * down * Math.sin(time * 0.07)),
					uTilt: mix(
						Math.PI / 2,
						0.04 + 0.016 * Math.sin(time * 0.05),
						down
					),
					uRoll: down * mix(0.05, 0.4, upright),
					uZoom: zoom * mix(1, 0.8, down),
					uMass: mass * ease(progress, -0.01, 0.015),
					uHole: [hole.x, hole.y],
					uPageScale: [1 / (tall * aspect), 1 / tall],
					uEaten: eaten * reach,
					uWound: 10 * eaten,
					uTorn: ease(progress, 0.05, 0.85),
					uGas: gas,
					uTime: time,
					// Steps that never line up, so no pattern shows.
					uJitter:
						gas > 0
							? [(frames * 0.7549) % 1, (frames * 0.5698) % 1]
							: [0.5, 0.5],
				}
			)
			gl.disable(gl.BLEND)
			const chain = [picture, ...blurs]
			for (let i = 1; i < chain.length; i++)
				pass(programs.blur, chain[i], { uImage: chain[i - 1].texture })
			gl.enable(gl.BLEND)
			gl.blendFunc(gl.ONE, gl.ONE)
			for (let i = blurs.length - 1; i > 0; i--)
				pass(programs.blur, blurs[i - 1], { uImage: blurs[i].texture })
			gl.disable(gl.BLEND)
			pass(
				programs.develop,
				null,
				{ uImage: picture.texture, uBloom: blurs[0].texture },
				{ uFlare: ease(progress, 0.15, 0.9) }
			)
		},
		destroy() {
			free()
			gl.getExtension("WEBGL_lose_context")?.loseContext()
		},
	}
}
