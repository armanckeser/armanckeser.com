import type { Film } from "../shelf"

/**
 * Reads the public RSS feed of Letterboxd. It has no open API, but it publishes
 * a member's diary as a feed, which needs no key. The feed is flat and regular,
 * so it is read with a few patterns rather than an XML parser. (Books come from
 * Hardcover's API instead: see ./hardcover.)
 */

/** The body of each <item> in a feed. */
export function itemsOf(xml: string): string[] {
	return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => m[1])
}

const decode = (text: string) =>
	text
		.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
		.replace(/&#x([0-9a-f]+);/gi, (_, n) =>
			String.fromCodePoint(Number.parseInt(n, 16))
		)
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&(apos|#39);/g, "'")
		.replace(/&amp;/g, "&")

/** The text of one element of an item, with CDATA unwrapped. Empty if absent. */
export function fieldOf(item: string, tag: string): string {
	const match = item.match(
		new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`)
	)
	if (!match) return ""
	const cdata = match[1].match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)
	return (cdata ? cdata[1] : decode(match[1])).trim()
}

/** Diary entries from a Letterboxd feed, most recently watched first. */
export function parseFilms(xml: string): Film[] {
	return (
		itemsOf(xml)
			.map((item): Film | null => {
				const title = fieldOf(item, "letterboxd:filmTitle")
				const watched = fieldOf(item, "letterboxd:watchedDate")
				// Lists and reviews without a watch date share the feed; they are not diary entries.
				if (!title || !watched) return null
				const rating = Number.parseFloat(
					fieldOf(item, "letterboxd:memberRating")
				)
				const year = Number.parseInt(
					fieldOf(item, "letterboxd:filmYear"),
					10
				)
				return {
					title,
					year: Number.isNaN(year) ? null : year,
					rating: Number.isNaN(rating) ? null : rating,
					rewatch: fieldOf(item, "letterboxd:rewatch") === "Yes",
					watched,
					href: fieldOf(item, "link"),
					poster:
						fieldOf(item, "description").match(
							/<img src="([^"]+)"/
						)?.[1] ?? null,
				}
			})
			.filter((film): film is Film => film !== null)
			// The feed is in the order things were logged, which is not always the order they were watched.
			.sort((a, b) => b.watched.localeCompare(a.watched))
	)
}

async function get(url: string): Promise<string> {
	const res = await fetch(url, {
		headers: {
			"User-Agent": "armanckeser.com (personal site build)",
			Accept: "application/rss+xml, application/xml, text/xml",
		},
		signal: AbortSignal.timeout(15_000),
	})
	if (!res.ok) throw new Error(`${url} answered ${res.status}`)
	return res.text()
}

export async function fetchFilms(member: string): Promise<Film[]> {
	return parseFilms(await get(`https://letterboxd.com/${member}/rss/`))
}
