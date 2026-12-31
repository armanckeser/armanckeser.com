/**
 * A project is any of my repositories tagged `portfolio`. Each can carry two
 * images at fixed paths, which is what lets the site pick them up with no
 * per-project configuration:
 *
 * - `img/cover.png`: the still shown on the project's tile.
 * - `img/hero.gif`: the README demo, played on hover like a store trailer.
 *
 * A project without a cover is listed as a line of `ls -l` instead of a tile.
 */
export type Project = {
	/** The repository name, which is also what `open <name>` takes in the shell. */
	name: string
	title: string
	description: string
	/** What sort of thing it is, in words: "Self-hosted app", "Use it in your browser". */
	kind: string
	/** The label on the link out: "Preview" for a demo, "Try it" for the app itself. */
	action: string
	stars: number
	/** The repository page, or null for a private repository a visitor cannot open. */
	url: string | null
	homepage: string | null
	updated: string
	cover: { src: string; width: number; height: number } | null
	preview: string | null
}

// These lead the list, in this order; everything else follows in the order given.
const PINNED = ["stard", "jellymeme", "kumbara", "wishlist"]

// These get a line of `ls -l` rather than a tile, even when they have a cover.
const LISTED = ["downstream"]

const rank = (name: string) => {
	const i = PINNED.indexOf(name)
	return i === -1 ? PINNED.length : i
}

/** The order projects are shown in, and which of them get a tile. */
export const arrange = (projects: Project[]): Project[] =>
	projects
		.map(p => (LISTED.includes(p.name) ? { ...p, cover: null } : p))
		// The sort is stable, so unpinned projects keep their order.
		.sort((a, b) => rank(a.name) - rank(b.name))

/** Where a click on the project should go: the running app if there is one. */
export const projectHref = (p: Pick<Project, "homepage" | "url">) =>
	p.homepage ?? p.url

/**
 * A plain-language label from the repo's topics, instead of showing the topics (framework names) themselves.
 *
 * A homepage means there is something to open, and the `preview` topic says what:
 * with it, the page is a demo on made-up data and the real thing is elsewhere;
 * without it, the page is the app itself and a visitor can start using it there.
 */
export function kindOf(topics: string[], homepage: string | null): string {
	const selfHosted = topics.includes("self-hosted")
	if (homepage && topics.includes("preview"))
		return selfHosted ? "Try the demo, then self-host" : "Try the demo"
	if (homepage) return "Use it in your browser"
	if (selfHosted) return "Self-hosted app"
	return "Open source"
}

/** The short label for the link out, so the card never has to print a hostname. */
export function actionOf(topics: string[], homepage: string | null): string {
	if (!homepage) return "GitHub"
	return topics.includes("preview") ? "Preview" : "Try it"
}
