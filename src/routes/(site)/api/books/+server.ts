import snapshot from "$lib/data/books.json"
import { fetchBooks } from "$lib/server/hardcover"
import type { Book } from "$lib/shelf"
import { json } from "@sveltejs/kit"
import type { RequestHandler } from "./$types"

export const prerender = true

const SHOWN = 18

// Read from Hardcover when the site is built (daily), with the last committed
// list standing in if there is no token or the API cannot be reached.
export const GET: RequestHandler = async () => {
	let books: Book[] = snapshot
	const token = process.env.HARDCOVER_TOKEN
	if (!token) console.warn("[Books] No HARDCOVER_TOKEN: showing the snapshot")
	else
		try {
			const live = await fetchBooks(token)
			if (live.length) books = live
		} catch (error) {
			console.error("[Books] Hardcover unavailable:", error)
		}
	return json(books.slice(0, SHOWN), {
		headers: { "Cache-Control": "public, max-age=3600" },
	})
}
