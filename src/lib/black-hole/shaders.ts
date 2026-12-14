/**
 * A black hole that eats a page, drawn by following each pixel's light
 * backwards through curved space (Schwarzschild, in units of the hole's radius).
 *
 * The page lies flat in the plane the hole spins in, and the camera starts
 * straight above it, so the first frame is the page exactly as it was. From
 * there it is one shot: the hole grows, the page winds into it and becomes the
 * glowing gas around it, and the camera comes down to the gas's level.
 *
 * The look follows what DNEG wrote about Interstellar's (arXiv:1502.03808): a
 * camera nearly level with the disk, a disk with frayed edges, colour shifts
 * held back, and the soft flare of a real lens.
 */

export const vertex = `#version 300 es
void main() {
	vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
	gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

export const scene = `#version 300 es
precision highp float;
precision highp sampler3D;

uniform vec2 uSize;
/** Where the hole is on screen, from the bottom left, as a share of the screen. */
uniform vec2 uCenter;
/** Camera: distance from the hole, height above the plane (radians), roll, width of view. */
uniform float uDistance, uTilt, uRoll, uZoom;
/** The hole's radius, in the units the page and camera are measured in. */
uniform float uMass;
uniform sampler2D uPage;
/** The hole on the page (from its top left), and page widths and heights per unit. */
uniform vec2 uHole, uPageScale;
/** How much of the page is gone (as a radius), how far it has wound up, how torn it is. */
uniform float uEaten, uWound, uTorn;
uniform sampler3D uNoise;
uniform float uGas, uTime;
/** Different every frame; frames are blended, so this evens out. */
uniform vec2 uJitter;
out vec4 color;

const float TURN = 6.2831853;
const float FAR = 60.0;
const float INNER = 2.7, OUTER = 15.0;

// What has been seen so far along this pixel's light, nearest first.
vec3 seen = vec3(0.0);
float through = 1.0;

vec4 hash4(vec3 p) {
	vec4 q = fract(vec4(p.xyzx) * vec4(0.1031, 0.1030, 0.0973, 0.1099));
	q += dot(q, q.wzxy + 33.33);
	return fract((q.xxyz + q.yzzw) * q.zywx);
}

// The colour of gas by how hot it is: ember, copper, cream, white.
vec3 glow(float heat) {
	vec3 c = mix(vec3(0.9, 0.14, 0.02), vec3(1.0, 0.36, 0.1), smoothstep(0.1, 0.32, heat));
	c = mix(c, vec3(1.0, 0.68, 0.4), smoothstep(0.28, 0.65, heat));
	return mix(c, vec3(1.0, 0.9, 0.8), smoothstep(0.55, 1.0, heat));
}

// The page, where light crosses the plane it lies in.
void page(vec3 at) {
	float r = length(at.xz);
	float rho = r * uMass;
	if (r < 1.0 || uTorn >= 1.0) return;
	// Everything moves inwards by the same area, and turns more the closer it is:
	// what is here now came from further out. Near the hole that pulls it into threads.
	float from = sqrt(rho * rho + uEaten * uEaten);
	float angle = atan(at.z, at.x) + uWound / (0.6 + pow(rho, 1.4));
	vec2 source = from * vec2(cos(angle), sin(angle));
	vec2 uv = uHole + source * uPageScale;
	vec2 inside = min(uv, 1.0 - uv) / uPageScale;
	float edge = min(inside.x, inside.y);

	float ragged = texture(uNoise, vec3(source * 0.05, 0.3)).r;
	float fine = texture(uNoise, vec3(source * 0.21, 0.7)).r;
	float rim = edge - uTorn * (0.2 + 3.0 * ragged);
	float alpha = smoothstep(0.0, 0.004 + 0.05 * uTorn, rim);
	if (alpha <= 0.0) return;

	float squeeze = max(0.0, log2(from / max(rho, 1e-4)));
	vec3 ink = pow(textureLod(uPage, uv, squeeze).rgb, vec3(2.2));
	// Undoes what develop() does, so an untouched page comes out as it went in.
	vec3 cold = -log(1.0 - min(ink, 0.97)) / 1.15;

	float heat = pow(INNER / max(r, INNER), 1.2);
	float hot = smoothstep(13.0, 2.5, r + 5.0 * (fine - 0.5));
	float bright = dot(ink, vec3(0.3, 0.5, 0.2));
	vec3 burning = glow(heat) * (0.25 + 4.0 * heat * heat) * (0.25 + 0.6 * bright + 1.1 * fine * fine);
	// The room's light goes out, and what is left of the page is lit by the hole.
	float lamp = 1.0 / (1.0 + rho * rho * 0.035);
	vec3 lit = mix(cold * mix(1.0, lamp * (1.0 - 0.7 * uTorn), smoothstep(0.0, 0.45, uTorn)), burning, hot);
	// Light climbing out from close by arrives dimmed.
	lit *= sqrt(1.0 - 1.0 / max(r, 1.001));
	seen += through * alpha * (lit + 0.003);
	through *= 1.0 - alpha;
}

// Crossing the page's plane along a straight stretch of light.
void straight(vec3 a, vec3 b) {
	if (a.y * b.y < 0.0) page(mix(a, b, a.y / (a.y - b.y)));
}

float cloud(float r, float turns, float y) {
	float a = texture(uNoise, vec3(r * 0.2, turns * 1.0, y * 0.2)).r;
	float b = texture(uNoise, vec3(r * 0.79, turns * 2.0 + 0.4, y * 0.5 + 0.3)).r;
	float c = texture(uNoise, vec3(r * 2.9, turns * 3.0, y * 1.8)).r;
	return 0.34 * a + 0.3 * b + 0.36 * c;
}

float thickness(float r) { return 0.02 + 0.016 * r; }

void gas(vec3 at, float dt, float spin) {
	float r = length(at.xz);
	if (r < INNER - 0.5 || r > OUTER) return;
	float h = thickness(r);
	if (abs(at.y) > 3.0 * h) return;

	float orbit = sqrt(0.5 / (r * r * r));
	float turns = atan(at.z, at.x) / TURN;
	// Inner gas laps outer gas, which would wind any pattern into a blur. Two
	// copies take turns: one is unwound while the other is showing.
	const float PERIOD = 44.0;
	vec2 phase = uTime / PERIOD + vec2(0.0, 0.5);
	vec2 age = fract(phase), lap = floor(phase);
	vec2 w = 1.0 - abs(2.0 * age - 1.0);
	vec2 turned = turns + uTime * 0.004 + (age - 0.5) * PERIOD * orbit * 0.34 + lap * 0.37;
	float n = (w.x * (cloud(r, turned.x, at.y) - 0.5) + w.y * (cloud(r + 3.1, turned.y, at.y) - 0.5)) / length(w) + 0.5;

	// Flat and dense close in; further out it lifts off the plane and frays.
	float loose = smoothstep(4.5, OUTER, r);
	float y = at.y - loose * h * 2.4 * (n - 0.5);
	float level = exp(-y * y / (h * h * (0.35 + 1.1 * n)));
	float body = smoothstep(INNER - 0.5, INNER + 0.25, r) * (1.0 - smoothstep(4.0, OUTER, r + 16.0 * (n - 0.42)));
	// Spreads out from the hole as the page feeds it.
	float fed = mix(INNER - 6.0, OUTER, uGas);
	body *= 1.0 - smoothstep(fed, fed + 6.0, r);
	float density = level * body * smoothstep(0.3 + 0.22 * loose, 0.58 + 0.2 * loose, n);
	if (density < 0.002) return;

	// Gas coming towards you is brighter and whiter. Held back, as the film did.
	float shift = sqrt(1.0 - 1.5 / r) / (1.0 + orbit * spin);
	float heat = pow(INNER / r, 1.05) * mix(1.0, shift * 1.2, 0.5);
	float streak = 0.06 + 3.6 * pow(smoothstep(0.28, 0.85, n), 2.4);
	vec3 light = glow(heat) * (0.22 * heat + 2.2 * heat * heat + 4.5 * pow(heat, 4.0)) * streak;
	float block = 1.0 - exp(-density * dt * mix(14.0, 0.3, sqrt(loose)));
	seen += through * block * light;
	through *= 1.0 - block;
}

// Almost empty, as in the film: a camera set for light this bright sees few stars.
vec3 sky(vec3 d, float wide) {
	vec3 p = d * 34.0;
	vec4 h = hash4(floor(p) + 71.0);
	if (h.w < 0.94) return vec3(0.0);
	// Squeezed sky is averaged, not sampled, or stars beside the hole would flicker.
	float own = uZoom / uSize.y * 0.7;
	float spread = clamp(wide * 0.5, own, 0.004);
	// Kept clear of the cell's walls, so no star is cut in half.
	vec3 at = normalize(floor(p) + 0.3 + 0.4 * h.xyz);
	float off = length(cross(at, d)) / spread;
	float rank = fract(h.w * 971.0);
	float bright = 0.04 + 0.5 * pow(rank, 6.0);
	return vec3(0.9, 0.95, 1.0) * exp(-off * off) * bright * pow(own / spread, 3.0);
}

// What bends light outside the sphere we step through.
vec3 bend(vec3 x, vec3 v, float legs) {
	vec3 side = x - dot(x, v) * v;
	float b = max(length(side), 1e-3);
	float angle = legs / b * (1.0 - sqrt(max(0.0, 1.0 - b * b / (FAR * FAR))));
	return normalize(v - side / b * angle);
}

void main() {
	float far = uDistance / uMass;
	vec3 x = far * vec3(0.0, sin(uTilt), cos(uTilt));
	vec3 forward = vec3(0.0, -sin(uTilt), -cos(uTilt));
	vec3 right = vec3(1.0, 0.0, 0.0);
	vec2 p = (gl_FragCoord.xy + uJitter - 0.5 - uCenter * uSize) / uSize.y * uZoom;
	p = mat2(cos(uRoll), -sin(uRoll), sin(uRoll), cos(uRoll)) * p;
	vec3 v = normalize(forward + p.x * right + p.y * cross(right, forward));

	vec3 aim = cross(x, v);
	float b = length(aim);
	float legs = 1.0;
	bool swallowed = false, near = true;
	if (far > FAR) {
		legs = 2.0;
		near = b < FAR;
		vec3 enter = x + v * (-dot(x, v) - sqrt(max(0.0, FAR * FAR - b * b)));
		straight(x, near ? enter : x + v * far * 4.0);
		if (near) x = enter;
	}
	if (near && through > 0.004) {
		float h2 = b * b;
		float r = length(x);
		vec3 pull = -1.5 * h2 * x / pow(r, 5.0);
		float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uJitter.x + 0.5 * uJitter.y);
		for (int i = 0; i < 320; i++) {
			float dt = min(0.07 * r, 3.0);
			// Short steps where there is gas to pass through.
			if (uGas > 0.0 && r < OUTER + 3.0) {
				float h = thickness(length(x.xz));
				dt = min(dt, max(0.8 * h + 0.008 * r, 0.45 * (abs(x.y) - h)));
			}
			vec3 was = x;
			v += 0.5 * dt * pull;
			x += dt * v;
			r = length(x);
			pull = -1.5 * h2 * x / pow(r, 5.0);
			v += 0.5 * dt * pull;
			straight(was, x);
			if (uGas > 0.0) gas(mix(was, x, grain), dt, aim.y);
			if (r < 1.0) { swallowed = true; break; }
			if (through < 0.004 || (r > FAR && dot(x, v) > 0.0)) break;
		}
		v = normalize(v);
		if (!swallowed) straight(x, x + v * FAR * 60.0);
	}
	vec3 d = bend(x, v, legs);
	float orbit = uTime * 0.006;
	d.xz = mat2(cos(orbit), -sin(orbit), sin(orbit), cos(orbit)) * d.xz;
	float wide = length(fwidth(d));
	if (!swallowed) seen += through * sky(d, wide);

	// How much flare may spill here: little over the hole itself, which stays
	// dark. (2.6 is how near light can be aimed and still get past.)
	float spill = mix(1.0, mix(0.12, 1.0, smoothstep(2.4, 5.0, b)), through);
	color = vec4(min(seen, 30.0), spill);
}`

/** A half-size copy, or (added on the way back up) a softened double-size one. */
export const blur = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uSize;
out vec4 color;
void main() {
	vec2 uv = gl_FragCoord.xy / uSize;
	vec2 s = 1.0 / vec2(textureSize(uImage, 0));
	vec3 sum = 4.0 * texture(uImage, uv).rgb;
	sum += 2.0 * (texture(uImage, uv + vec2(s.x, 0.0)).rgb + texture(uImage, uv - vec2(s.x, 0.0)).rgb
		+ texture(uImage, uv + vec2(0.0, s.y)).rgb + texture(uImage, uv - vec2(0.0, s.y)).rgb);
	sum += texture(uImage, uv + s).rgb + texture(uImage, uv - s).rgb
		+ texture(uImage, uv + vec2(s.x, -s.y)).rgb + texture(uImage, uv + vec2(-s.x, s.y)).rgb;
	color = vec4(sum / 16.0, 1.0);
}`

export const develop = `#version 300 es
precision highp float;
uniform sampler2D uImage, uBloom;
uniform vec2 uSize;
uniform float uFlare;
out vec4 color;
void main() {
	vec2 uv = gl_FragCoord.xy / uSize;
	vec4 drawn = texture(uImage, uv);
	vec3 light = drawn.rgb + 0.024 * uFlare * drawn.a * texture(uBloom, uv).rgb;
	// Anything this faint is switched off, so an OLED's black is really black.
	light = max(light - 0.003, 0.0);
	vec3 shown = pow(1.0 - exp(-light * 1.15), vec3(1.0 / 2.2));
	// A grain of noise where there is light hides the steps in dark gradients.
	float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
	color = vec4(shown + step(0.004, shown) * grain / 255.0, 1.0);
}`
