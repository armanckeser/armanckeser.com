<script lang="ts">
import { base } from "$app/paths"
import PostSheet from "$lib/components/PostSheet.svelte"
import Seo from "$lib/components/Seo.svelte"

const install =
	"docker compose -f oci://ghcr.io/armanckeser/wishlist-stack:latest up -d"
</script>

<Seo
  title="A self-hosted camelcamelcamel alternative for any store"
  description="Wishlist tracks prices from any store link on your own server, checks once a day, and notifies you when a price drops."
  path="/camelcamelcamel-alternative"
/>

<div class="mx-auto max-w-[46rem] pb-16 sm:px-6">
  <PostSheet title="A camelcamelcamel alternative for any store" plain>
    <p>
      camelcamelcamel and Keepa track Amazon prices. For other stores, such as a clothing brand's own
      shop or a beauty retailer, you need something that reads the product page itself.
      <a href="https://github.com/armanckeser/wishlist" rel="noopener">Wishlist</a> is a free,
      open-source app that does that on your own server.
    </p>

    <figure>
      <img
        src="{base}/img/wishlist-price-tracking.png"
        alt="Wishlist price history for an item added at $185 that dropped to $168 and then $149, a 19% drop"
        width="840"
        height="600"
        loading="lazy"
      />
    </figure>

    <h2>How the tracking works</h2>
    <ul>
      <li>Paste a product link. Wishlist reads the name, photo and price from the page.</li>
      <li>Every saved item is checked once a day. A drop or a rise sends a notification.</li>
      <li>The chart starts at the price you added the item at.</li>
      <li>
        If a link moves to a different product or a category page, Wishlist shows "Link moved" instead
        of recording a wrong price.
      </li>
      <li>
        Stores that show a JavaScript challenge need FlareSolverr, an optional browser container you
        point Wishlist at.
      </li>
    </ul>

    <h2>What Wishlist does not do</h2>
    <p>
      Wishlist only knows prices from the day you save an item, so there is no years-long history and
      no search across a whole store. Use camelcamelcamel for Amazon history, and Wishlist for the
      things you are actually waiting to buy.
    </p>

    <h2>Set up</h2>
    <p>On a machine with Docker:</p>
    <pre><code>{install}</code></pre>
    <p>
      Open <code>http://&lt;server&gt;:8080</code> and create your account. The
      <a href="https://github.com/armanckeser/wishlist#readme" rel="noopener">README</a> covers the
      app stores for Umbrel, CasaOS, Cosmos, Runtipi and Portainer.
    </p>
  </PostSheet>
</div>

<style>
  figure {
    margin: 1.5rem 0;
  }

  img {
    display: block;
    max-width: 100%;
    height: auto;
    border-radius: 0.75rem;
    border: 1px solid hsl(var(--border));
  }

  pre {
    overflow-x: auto;
    padding: 0.75rem 1rem;
    border-radius: 0.375rem;
    background: hsl(var(--muted));
    font-size: 0.8125rem;
  }
</style>
