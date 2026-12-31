import { listPosts } from "$lib/server/posts"
import { describe, expect, it } from "vitest"
import type { BlogPost } from "../types"
import { popular } from "./config"
import { homePosts } from "./posts"

/** Newest first, the order the site hands them over in. */
const posts: BlogPost[] = [
	{ slug: "/writing/december", title: "December", date: "2026-12-01" },
	{ slug: "/writing/hit", title: "Hit", date: "2026-11-01" },
	{ slug: "/writing/october", title: "October", date: "2026-10-01" },
	{ slug: "/writing/september", title: "September", date: "2026-09-01" },
	{ slug: "/writing/august", title: "August", date: "2026-08-01" },
	{ slug: "/writing/old-hit", title: "Old hit", date: "2025-01-01" },
]

const titles = (list: BlogPost[]) => list.map(p => p.title)

describe("homePosts", () => {
	it("test_home_posts_lists_popular_in_the_given_order_when_dates_disagree", () => {
		const home = homePosts(posts, ["old-hit", "hit"])

		expect(titles(home.popular)).toEqual(["Old hit", "Hit"])
	})

	it("test_home_posts_fills_the_cards_with_other_posts_when_a_popular_one_is_new", () => {
		// Regression guarded: a post in both places shows twice on one screen.
		const home = homePosts(posts, ["old-hit", "hit"])

		expect(titles(home.newest)).toEqual([
			"December",
			"October",
			"September",
		])
	})

	it("test_home_posts_skips_a_popular_slug_when_no_post_has_it", () => {
		const home = homePosts(posts, ["renamed-post", "hit"])

		expect(titles(home.popular)).toEqual(["Hit"])
	})
})

describe("popular", () => {
	it("test_popular_names_published_posts_when_the_site_builds", async () => {
		// Regression guarded: a renamed or unpublished post drops off the home
		// page without a word, since an unknown slug is skipped.
		const published = (await listPosts())
			.filter(p => p.published !== false)
			.map(p => p.slug)

		expect(popular).not.toHaveLength(0)
		for (const slug of popular) expect(published).toContain(slug)
	})
})
