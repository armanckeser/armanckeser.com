<script lang="ts">
import PostSheet from "$lib/components/PostSheet.svelte"
import Seo from "$lib/components/Seo.svelte"

let price = $state<number | null>(150)
let daysPer100 = $state(3)

const days = $derived(
	price && price > 0 ? Math.max(1, Math.floor((price / 100) * daysPer100)) : 0
)
const buyOn = $derived.by(() => {
	const date = new Date()
	date.setDate(date.getDate() + days)
	return date.toLocaleDateString(undefined, {
		weekday: "long",
		month: "long",
		day: "numeric",
	})
})
</script>

<Seo
  title="How long should I wait before buying this?"
  description="A 30-day rule calculator that scales with the price: type a price and get the date you can buy the item. Wait 3 days for every $100, and at least one day for anything."
  path="/how-long-to-wait-before-buying"
/>

<div class="mx-auto max-w-[46rem] pb-16 sm:px-6">
  <PostSheet title="How long should I wait before buying this?" plain>
    <p>Type the price. The wait is 3 days for every $100, and at least one day for anything.</p>

    <form class="calc" onsubmit={(e) => e.preventDefault()}>
      <label>
        <span>Price ($)</span>
        <input type="number" inputmode="decimal" min="0" step="1" bind:value={price} />
      </label>
      <label>
        <span>Days per $100</span>
        <input type="number" inputmode="numeric" min="1" max="30" step="1" bind:value={daysPer100} />
      </label>
    </form>

    {#if days > 0}
      <p class="result" aria-live="polite">
        Wait <strong>{days} {days === 1 ? "day" : "days"}</strong>. Still want the item on
        <strong>{buyOn}</strong>? Buy then.
      </p>
    {/if}

    <h2>Why a wait works</h2>
    <p>
      A wait that grows with the price gives a $20 phone case one day and a $900 laptop 27 days, so
      the time you spend thinking matches the money at stake.
    </p>

    <h2>The 24-hour and 30-day rules</h2>
    <p>
      The 24-hour rule waits one day before any non-essential purchase. The 30-day rule waits a month.
      Both use one number for every price: a day is short for a laptop, and a month is long for a phone
      case.
    </p>

    <h2>Stop impulse buying with a waiting list</h2>
    <p>
      Instead of buying, write the item down with today's date. When the wait is over, check whether
      you still want the item. If you don't, you saved the whole price.
    </p>

    <h2>Let an app keep the list</h2>
    <p>
      <a href="https://github.com/armanckeser/wishlist" rel="noopener">Wishlist</a> is a free,
      open-source app you run on your own server that keeps the list for you. Paste a product link, and each item counts down with
      this rule. Your allowance grows by the second, and buying before an item is ready freezes the
      allowance for 7 days.
    </p>
  </PostSheet>
</div>

<style>
  .calc {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    margin: 1.5rem 0 1rem;
  }

  label {
    display: flex;
    flex: 1 1 10rem;
    flex-direction: column;
    gap: 0.375rem;
    font-size: 0.875rem;
  }

  input {
    padding: 0.5rem 0.75rem;
    border: 1px solid hsl(var(--border));
    border-radius: 0.375rem;
    background: transparent;
    font: inherit;
    font-size: 1.125rem;
  }

  .result {
    font-size: 1.125rem;
  }
</style>
