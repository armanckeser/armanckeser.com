import type { Project } from "$lib/projects"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { SiteShell } from "./shell"

const site = {
	posts: [
		{
			slug: "sixth-year",
			title: "Sixth year",
			path: "/writing/sixth-year",
		},
		{ slug: "llm-zero", title: "LLM zero", path: "/writing/llm-zero" },
	],
	projects: [
		{
			name: "stard",
			title: "Stard",
			description: "A card game",
			url: "https://github.com/armanckeser/stard",
			homepage: null,
		} as Project,
	],
	source: async (slug: string) => `the source of ${slug}\n`,
	films: async () => [],
	books: async () => [],
}

const host = {
	navigate: vi.fn(),
	openExternal: vi.fn(),
	toggleTheme: vi.fn(),
	close: vi.fn(),
}

let shell: SiteShell
let screen: string

beforeEach(async () => {
	vi.clearAllMocks()
	screen = ""
	shell = new SiteShell(site, host, "https://example.com")
	await shell.attach(data => {
		screen += data
	})
	screen = ""
})

/** Presses keys one at a time, the way the emulator delivers them. */
async function press(...keys: string[]) {
	for (const key of keys) await shell.input(key)
}
const enter = (line: string) => press(...line, "\r")

describe("SiteShell", () => {
	it("reads posts as files, through pipes", async () => {
		await enter("cat writing/*.md | grep sixth")
		expect(screen).toContain("the source of sixth-year")
		expect(screen).not.toContain("the source of llm-zero")
	})

	it("completes a path with Tab and opens the page it names", async () => {
		await press(..."open wr", "\t", "si", "\t", "\r")
		expect(host.navigate).toHaveBeenCalledExactlyOnceWith(
			"/writing/sixth-year"
		)
		expect(host.close).toHaveBeenCalledOnce()
	})

	it("opens a project by its bare name in a new tab", async () => {
		await enter("open stard")
		expect(host.openExternal).toHaveBeenCalledWith(
			"https://github.com/armanckeser/stard"
		)
		expect(host.close).not.toHaveBeenCalled()
	})

	it("says so when there is nothing to open", async () => {
		await enter("open nowhere")
		expect(screen).toContain("open: nowhere: nothing to open there")
		expect(host.navigate).not.toHaveBeenCalled()
	})

	it("moves the page along with cd, there and back", async () => {
		await enter("cd writing")
		await enter("cd ~")
		expect(host.navigate.mock.calls).toEqual([["/writing"], ["/"]])
	})

	it("recalls and lists what was typed", async () => {
		await enter("echo one")
		await press("\x1b[A", "\r")
		expect(screen.match(/^one\r$/gm)).toHaveLength(2)
		screen = ""
		await enter("history")
		expect(screen).toContain("   2  echo one")
	})

	it("leaves a history search on Escape before closing the terminal", async () => {
		await enter("echo one")
		await press("\x12", "o", "\x1b")
		expect(host.close).not.toHaveBeenCalled()
		await press("\x1b")
		expect(host.close).toHaveBeenCalledOnce()
	})

	it("closes on Ctrl+D only when the line is empty", async () => {
		await press("l", "\x04")
		expect(host.close).not.toHaveBeenCalled()
		await press("\x7f", "\x04")
		expect(host.close).toHaveBeenCalledOnce()
	})

	it("closes on exit", async () => {
		await enter("exit")
		expect(host.close).toHaveBeenCalledOnce()
	})
})
