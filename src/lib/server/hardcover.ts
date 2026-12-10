import type { Book } from "../shelf"

/**
 * Reads my books from Hardcover's GraphQL API at build time. Goodreads retired
 * its RSS feeds in October 2026, and Hardcover has no public feed, so this
 * needs a personal token in HARDCOVER_TOKEN, scoped read:me:content,
 * read:library:public and read:catalog:data, so it can only see what is public.
 * See https://docs.hardcover.app/api/getting-started.
 */

const API = "https://api.hardcover.app/v1/graphql"

// One top-level field (`me`), so the build costs one request of the daily limit.
const QUERY = `query Shelf {
	me {
		reading: user_books(where: {status_id: {_eq: 2}}, order_by: {updated_at: desc}) { ...entry }
		read: user_books(where: {status_id: {_eq: 3}}, order_by: {last_read_date: desc_nulls_last}, limit: 30) { ...entry }
	}
}
fragment entry on user_books {
	rating
	last_read_date
	book {
		title
		slug
		image { url }
		contributions(limit: 1) { author { name } }
	}
}`

type Entry = {
	rating: number | string | null
	last_read_date: string | null
	book: {
		title: string
		slug: string
		image: { url: string | null } | null
		contributions: { author: { name: string } | null }[]
	}
}

export type Shelf = { reading: Entry[]; read: Entry[] }

function bookOf(entry: Entry, reading: boolean): Book {
	const rating = Number(entry.rating)
	return {
		title: entry.book.title,
		author: (entry.book.contributions[0]?.author?.name ?? "").replace(
			/\s+/g,
			" "
		),
		// Hardcover rates in halves, and leaves an unrated book null.
		rating: rating > 0 ? rating : null,
		reading,
		read: reading ? null : entry.last_read_date,
		href: `https://hardcover.app/books/${entry.book.slug}`,
		cover: entry.book.image?.url ?? null,
	}
}

/** What is being read now, then what was finished, most recent first. */
export function parseBooks({ reading, read }: Shelf): Book[] {
	return [
		...reading.map(entry => bookOf(entry, true)),
		...read
			.map(entry => bookOf(entry, false))
			.filter(book => book.read)
			.sort((a, b) => (b.read ?? "").localeCompare(a.read ?? "")),
	]
}

export async function fetchBooks(token: string): Promise<Book[]> {
	const res = await fetch(API, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${token}`,
			"User-Agent": "armanckeser.com (personal site build)",
		},
		body: JSON.stringify({ query: QUERY }),
		signal: AbortSignal.timeout(15_000),
	})
	if (!res.ok) throw new Error(`Hardcover answered ${res.status}`)
	const body = await res.json()
	if (body.errors) throw new Error(JSON.stringify(body.errors))
	const [me] = body.data.me
	return parseBooks(me)
}
