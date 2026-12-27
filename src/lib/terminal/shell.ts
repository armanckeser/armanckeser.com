import { type Project, projectHref } from "$lib/projects"
import { type Book, type Film, stars } from "$lib/shelf"
import { BashShell } from "@wterm/just-bash"
import { type ExecResult, defineCommand } from "just-bash"

const HOME = "/home/user"

export type Site = {
	posts: { slug: string; title: string; path: string }[]
	projects: Project[]
	/** The post's source, read the first time a command touches the file. */
	source: (slug: string) => Promise<string>
	films: () => Promise<Film[]>
	books: () => Promise<Book[]>
}

/** What the shell can do to the page around it. */
export type Host = {
	navigate: (href: string) => void
	openExternal: (href: string) => void
	toggleTheme: () => void
	close: () => void
}

type Entry = {
	/** Where `open` goes, and where the page follows `cd`. */
	href: string
	title?: string
	/** Absent for a directory. */
	content?: string | (() => Promise<string>)
}

const shelfLine = (
	when: string | null,
	rating: number | null,
	title: string,
	by: string | number | null
) =>
	`${(when ?? "").padEnd(12)}${(rating ? stars(rating) : "").padEnd(7)}${title}${by ? ` (${by})` : ""}\n`

/** The site as a home directory: every page is a file, keyed by its path from ~. */
function siteTree(site: Site): Map<string, Entry> {
	const tree = new Map<string, Entry>([
		["", { href: "/" }],
		["writing", { href: "/writing" }],
		["projects", { href: "/#projects" }],
	])
	for (const { slug, title, path } of site.posts)
		tree.set(`writing/${slug}.md`, {
			href: path,
			title,
			content: () => site.source(slug),
		})
	for (const project of site.projects) {
		const href = projectHref(project)
		if (!href) continue
		const { name, title, description } = project
		tree.set(`projects/${name}.md`, {
			href,
			title,
			content: `# ${title}\n\n${description}\n\n${href}\n`,
		})
	}
	tree.set("films.txt", {
		href: "/#films",
		title: "What I watched",
		content: async () =>
			(await site.films())
				.map(f => shelfLine(f.watched, f.rating, f.title, f.year))
				.join(""),
	})
	tree.set("books.txt", {
		href: "/#books",
		title: "What I read",
		content: async () =>
			(await site.books())
				.map(b =>
					shelfLine(
						b.reading ? "reading" : b.read,
						b.rating,
						b.title,
						b.author
					)
				)
				.join(""),
	})
	for (const [name, href, title] of [
		["subscribe.url", "/subscribe", "Follow along"],
		["rss.url", "/rss.xml", "The feed"],
		["privacy.url", "/privacy", "Privacy"],
		["terms.url", "/terms", "Terms"],
	])
		tree.set(name, {
			href,
			title,
			content: `https://armanckeser.com${href}\n`,
		})
	return tree
}

const link = (href: string, text: string) =>
	`\x1b]8;;${href}\x1b\\${text}\x1b]8;;\x1b\\`
const accent = (text: string) => `\x1b[32m${text}\x1b[0m`
const muted = (text: string) => `\x1b[90m${text}\x1b[0m`
const ok = (stdout = ""): ExecResult => ({ stdout, stderr: "", exitCode: 0 })

const HELP = `${[
	["open", "list everything, as links"],
	["open <file>", "go to that page"],
	["cd writing", "the page follows you"],
	["theme", "switch light and dark"],
	["history", "what you typed"],
	["exit", "close the terminal"],
]
	.map(([usage, what]) => `${accent(usage.padEnd(13))}${what}`)
	.join("\n")}

The rest is bash: ls, cat, grep, pipes, loops.
${muted("grep -il agents writing/* | head -3")}
`

/** A bash shell whose home directory is the site. */
export class SiteShell {
	readonly #shell: BashShell
	readonly #tree: Map<string, Entry>
	readonly #host: Host
	readonly #origin: string

	constructor(site: Site, host: Host, origin: string, dir = "") {
		this.#tree = siteTree(site)
		this.#host = host
		this.#origin = origin
		// just-bash reads a file given as a function on first use; the adapter's
		// type only admits strings but hands the record straight through.
		const files = Object.fromEntries(
			[...this.#tree]
				.filter(([, entry]) => entry.content !== undefined)
				.map(([path, entry]) => [`${HOME}/${path}`, entry.content])
		) as Record<string, string>
		this.#shell = new BashShell({
			files,
			cwd: dir ? `${HOME}/${dir}` : HOME,
			env: { HOME, SHELL: "/bin/bash", TERM: "xterm-256color" },
			greeting: `Type ${accent("help")}. Tab completes, Esc closes.`,
			prompt: cwd =>
				`\x1b[34m${cwd.replace(HOME, "~")}\x1b[0m ${accent("❯")} `,
		})
	}

	async attach(write: (data: string) => void) {
		await this.#shell.attach(write)
		const bash = this.#shell.bash
		if (!bash) return

		bash.registerCommand(
			defineCommand("open", async ([arg], ctx) =>
				arg
					? this.#open(arg, ctx.fs.resolvePath(ctx.cwd, arg))
					: ok(this.#index())
			)
		)
		bash.registerCommand(
			defineCommand("theme", async () => {
				this.#host.toggleTheme()
				return ok()
			})
		)
		bash.registerCommand(
			defineCommand("whoami", async () =>
				ok("armanc: an engineer, still learning\n")
			)
		)

		// Bash builtins, which a registered command can't replace.
		const builtins: Record<string, () => ExecResult> = {
			help: () => ok(HELP),
			history: () =>
				ok(
					this.#shell["_history"]
						.map(
							(line: string, i: number) =>
								`${String(i + 1).padStart(4)}  ${line}\n`
						)
						.join("")
				),
			exit: () => {
				this.#host.close()
				return ok()
			},
		}
		const exec = bash.exec.bind(bash)
		bash.exec = async (line, options) => {
			const name = line.trim()
			return Object.hasOwn(builtins, name)
				? { ...builtins[name](), env: {} }
				: exec(line, options)
		}
	}

	/** Bytes from the keyboard. */
	async input(data: string) {
		const shell = this.#shell
		// Escape leaves a history search first, then the terminal.
		if (data === "\x1b" && !shell["_historySearch"])
			return this.#host.close()
		if (data === "\x04" && !shell["_line"]) return this.#host.close()

		const before = shell.cwd
		await shell.handleInput(data)
		if (shell.cwd === before) return
		const dir = this.#tree.get(this.#fromHome(shell.cwd))
		if (dir) this.#host.navigate(dir.href)
	}

	#fromHome(path: string) {
		return path === HOME ? "" : path.replace(`${HOME}/`, "")
	}

	#open(arg: string, path: string): ExecResult {
		const file = this.#fromHome(path)
		const entry = [file, `${file}.md`, `projects/${arg}.md`]
			.map(name => this.#tree.get(name))
			.find(Boolean)
		if (!entry)
			return {
				stdout: "",
				stderr: `open: ${arg}: nothing to open there. Run open to see what there is.\n`,
				exitCode: 1,
			}
		if (!entry.href.startsWith("http")) {
			this.#host.close()
			this.#host.navigate(entry.href)
			return ok()
		}
		this.#host.openExternal(entry.href)
		// A link as well, in case the browser blocked the new tab.
		return ok(`${link(entry.href, entry.href)}\n`)
	}

	/** Everything `open` takes, each line a link to it. */
	#index() {
		return [...this.#tree]
			.filter(([, entry]) => entry.title)
			.map(([path, { href, title }]) => {
				const url = new URL(href, this.#origin).href
				return `${link(url, accent(title ?? path))}  ${muted(path)}\n`
			})
			.join("")
	}
}
