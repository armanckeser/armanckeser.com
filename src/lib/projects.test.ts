import { describe, expect, it } from "vitest"
import { type Project, arrange } from "./projects"

const COVER = { src: "https://example.com/cover.png", width: 1200, height: 750 }

const project = (name: string, cover: Project["cover"] = COVER): Project => ({
	name,
	title: name,
	description: "",
	kind: "Open source",
	action: "GitHub",
	stars: 0,
	url: `https://github.com/armanckeser/${name}`,
	homepage: null,
	updated: "2026-12-31",
	cover,
	preview: null,
})

const names = (projects: Project[]) => projects.map(p => p.name)

describe("arrange", () => {
	it("test_arrange_leads_with_stard_then_jellymeme_when_others_were_pushed_later", () => {
		// Regression guarded: the page opened on a project with 4 stars while the
		// one with 87 was third.
		const arranged = arrange([
			project("four-quarters"),
			project("wishlist"),
			project("jellymeme"),
			project("kumbara"),
			project("stard"),
		])

		expect(names(arranged)).toEqual([
			"stard",
			"jellymeme",
			"kumbara",
			"wishlist",
			"four-quarters",
		])
	})

	it("test_arrange_keeps_the_given_order_when_projects_are_not_pinned", () => {
		const arranged = arrange([
			project("uscis-tracker"),
			project("four-quarters"),
			project("stard"),
			project("book-club"),
		])

		expect(names(arranged)).toEqual([
			"stard",
			"uscis-tracker",
			"four-quarters",
			"book-club",
		])
	})

	it("test_arrange_drops_the_cover_when_a_project_is_only_listed", () => {
		// Regression guarded: Downstream has a cover in its repo, which alone is
		// enough to give it a card.
		const [downstream] = arrange([project("downstream")])

		expect(downstream.name).toBe("downstream")
		expect(downstream.cover).toBeNull()
	})

	it("test_arrange_leaves_covers_alone_when_projects_are_not_listed", () => {
		const arranged = arrange([
			project("stard"),
			project("jellymeme", null),
			project("four-quarters"),
		])

		expect(arranged.map(p => p.cover)).toEqual([COVER, null, COVER])
	})

	it("test_arrange_does_not_reorder_its_input_when_called", () => {
		const given = [project("four-quarters"), project("stard")]

		arrange(given)

		expect(names(given)).toEqual(["four-quarters", "stard"])
	})
})
