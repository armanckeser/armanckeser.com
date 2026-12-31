<script lang="ts">
import { popular as popularNames } from "$lib/config"
import { homePosts } from "$lib/posts"
import type { BlogPost } from "../../types"
import PostCard from "./PostCard.svelte"

type Opening = { excerpt: string[]; minutes: number }

const { posts, openings = {} } = $props<{
	posts: BlogPost[]
	/** Keyed by the post's file name, which is the last segment of its slug. */
	openings?: Record<string, Opening>
}>()

const { newest, popular } = $derived(homePosts(posts, popularNames))

const fileOf = (slug: string) => slug.split("/").pop() ?? slug
</script>

{#snippet card(post: BlogPost)}
  <PostCard
    title={post.title}
    description={post.description}
    date={post.date}
    href={post.slug}
    excerpt={openings[fileOf(post.slug)]?.excerpt}
    minutes={openings[fileOf(post.slug)]?.minutes}
  />
{/snippet}

<!-- Phones: one swipeable row instead of a long scroll. -->
<div class="shelf -mx-4 flex gap-3 overflow-x-auto px-4 pb-6 pt-1 md:hidden" role="region" aria-label="Latest writing">
  {#each newest as post (post.slug)}
    <div class="shelf-slot w-[84%] shrink-0 snap-start">
      {@render card(post)}
    </div>
  {/each}
</div>

<!-- Wider screens: the popular posts take the place beside the newest one.
     Phones see only that list here, under the row above. -->
<div class="grid gap-6 md:grid-cols-2">
  {#each newest as post, i (post.slug)}
    <div class="hidden md:block">
      {@render card(post)}
    </div>
    {#if i === 0}
      <section class="self-center md:px-6" aria-labelledby="popular">
        <h3 id="popular" class="mb-3 font-mono text-sm font-normal text-muted-foreground">
          <span class="text-accent" aria-hidden="true">❯</span> ls ~/writing/popular
        </h3>
        <ul class="divide-y divide-border border-y border-border">
          {#each popular as hit (hit.slug)}
            <li data-sheet={fileOf(hit.slug)}>
              <a href={hit.slug} class="hit flex gap-3 py-3.5 font-serif text-primary">
                <span class="arrow font-mono text-accent" aria-hidden="true">→</span>
                <span class="title">{hit.title}</span>
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  {/each}
</div>

<style>
  .shelf {
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 1rem;
    scrollbar-width: none;
    overscroll-behavior-x: contain;
  }

  .hit {
    font-size: 1.0625rem;
    line-height: 1.4;
  }

  .title {
    text-decoration: underline;
    text-decoration-color: transparent;
    text-decoration-thickness: 0.07em;
    text-underline-offset: 0.18em;
    transition: text-decoration-color 150ms ease;
  }

  .arrow {
    transition: transform 200ms var(--ease-out);
  }

  .hit:active .title {
    text-decoration-color: hsl(var(--accent));
    transition-duration: 0ms;
  }

  @media (hover: hover) and (pointer: fine) {
    .hit:hover .title {
      text-decoration-color: hsl(var(--accent));
    }

    .hit:hover .arrow {
      transform: translateX(3px);
    }
  }
</style>
