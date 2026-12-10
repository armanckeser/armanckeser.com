import { describe, expect, it } from "vitest"
import { posterAt, stars } from "../shelf"
import { fieldOf, itemsOf, parseFilms } from "./feeds"
import { parseBooks } from "./hardcover"

const letterboxd = `<rss><channel><title>Letterboxd - Someone</title>
<item> <title>The Odyssey, 2026 - ★★★★★</title> <link>https://letterboxd.com/someone/film/the-odyssey/</link> <letterboxd:watchedDate>2026-09-04</letterboxd:watchedDate> <letterboxd:rewatch>No</letterboxd:rewatch> <letterboxd:filmTitle>The Odyssey</letterboxd:filmTitle> <letterboxd:filmYear>2026</letterboxd:filmYear> <letterboxd:memberRating>5.0</letterboxd:memberRating> <description><![CDATA[ <p><img src="https://a.ltrbxd.com/resized/film-poster/1/2/3-the-odyssey-0-600-0-900-crop.jpg?v=abc"/></p> <p>Watched on Friday.</p> ]]></description> </item>
<item> <title>Tom &amp; Jerry, 1992</title> <link>https://letterboxd.com/someone/film/tom-and-jerry/</link> <letterboxd:watchedDate>2026-09-27</letterboxd:watchedDate> <letterboxd:rewatch>Yes</letterboxd:rewatch> <letterboxd:filmTitle>Tom &amp; Jerry</letterboxd:filmTitle> <letterboxd:filmYear>1992</letterboxd:filmYear> <description><![CDATA[ <p>Watched on Sunday.</p> ]]></description> </item>
<item> <title>Favourite heists</title> <link>https://letterboxd.com/someone/list/favourite-heists/</link> <description><![CDATA[ <p>A list.</p> ]]></description> </item>
</channel></rss>`

describe("reading a feed", () => {
	it("test_items_of_returns_one_body_per_item", () => {
		expect(itemsOf(letterboxd)).toHaveLength(3)
	})

	it("test_field_of_unwraps_cdata_and_decodes_entities", () => {
		const [, entities] = itemsOf(letterboxd)
		expect(fieldOf(entities, "letterboxd:filmTitle")).toBe("Tom & Jerry")
		expect(fieldOf(entities, "description")).toBe(
			"<p>Watched on Sunday.</p>"
		)
	})

	it("test_field_of_is_empty_when_the_element_is_absent", () => {
		expect(fieldOf(itemsOf(letterboxd)[2], "letterboxd:filmTitle")).toBe("")
	})
})

describe("films", () => {
	const films = parseFilms(letterboxd)

	it("test_parse_films_skips_items_that_are_not_diary_entries", () => {
		expect(films.map(f => f.title)).not.toContain("Favourite heists")
		expect(films).toHaveLength(2)
	})

	it("test_parse_films_orders_by_watch_date_not_feed_order", () => {
		expect(films.map(f => f.watched)).toEqual(["2026-09-27", "2026-09-04"])
	})

	it("test_parse_films_reads_rating_rewatch_and_poster", () => {
		const [rewatched, rated] = films
		expect(rated).toMatchObject({
			title: "The Odyssey",
			year: 2026,
			rating: 5,
			rewatch: false,
			href: "https://letterboxd.com/someone/film/the-odyssey/",
		})
		expect(rated.poster).toContain("-0-600-0-900-crop.jpg")
		expect(rewatched).toMatchObject({
			rating: null,
			rewatch: true,
			poster: null,
		})
	})
})

describe("books", () => {
	const entry = (
		title: string,
		rating: number | null,
		day: string | null
	) => ({
		rating,
		last_read_date: day,
		book: {
			title,
			slug: title.toLowerCase().replace(/ /g, "-"),
			image: { url: `https://assets.hardcover.app/${title}.jpg` },
			contributions: [{ author: { name: "Michele Hansen" } }],
		},
	})

	it("test_parse_books_reads_rating_day_and_cover", () => {
		const [book] = parseBooks({
			reading: [],
			read: [entry("Deploy Empathy", 4.5, "2026-09-09")],
		})
		expect(book).toEqual({
			title: "Deploy Empathy",
			author: "Michele Hansen",
			rating: 4.5,
			reading: false,
			read: "2026-09-09",
			href: "https://hardcover.app/books/deploy-empathy",
			cover: "https://assets.hardcover.app/Deploy Empathy.jpg",
		})
	})

	it("test_parse_books_puts_reading_first_then_newest_finished_and_drops_undated", () => {
		const books = parseBooks({
			reading: [entry("Now", null, "2026-01-01")],
			read: [
				entry("Older", 3, "2026-01-02"),
				entry("Undated", null, null),
				entry("Newer", null, "2026-10-01"),
			],
		})
		expect(books.map(b => [b.title, b.read, b.rating])).toEqual([
			["Now", null, null],
			["Newer", "2026-10-01", null],
			["Older", "2026-01-02", 3],
		])
	})
})

describe("presentation helpers", () => {
	it("test_poster_at_rewrites_both_dimensions", () => {
		expect(posterAt("https://x/1-film-0-600-0-900-crop.jpg?v=1", 230)).toBe(
			"https://x/1-film-0-230-0-345-crop.jpg?v=1"
		)
	})

	it("test_stars_marks_a_half", () => {
		expect(stars(3.5)).toBe("★★★½")
		expect(stars(5)).toBe("★★★★★")
	})
})
