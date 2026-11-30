<script lang="ts">
import { base } from "$app/paths"
import PostSheet from "$lib/components/PostSheet.svelte"
import Seo from "$lib/components/Seo.svelte"

const install =
	"docker compose -f oci://ghcr.io/armanckeser/wishlist-stack:latest up -d"
</script>

<Seo
  title="A gift list you host yourself"
  description="A shared wish list on your own server. Friends open the link and claim a gift without making an account, so nobody buys the same thing twice."
  path="/self-hosted-gift-list"
/>

<div class="mx-auto max-w-[46rem] pb-16 sm:px-6">
  <PostSheet title="A gift list you host yourself" plain>
    <p>
      <a href="https://github.com/armanckeser/wishlist" rel="noopener">Wishlist</a> is a free,
      open-source app that runs on your own server. Save products from any store with a link, make
      the list public, and send the link to family before a birthday or the holidays.
    </p>

    <figure>
      <img
        src="{base}/img/wishlist-public-list.png"
        alt="A public wishlist on a phone: four items with photos and prices, each with an I'll get this button"
        width="390"
        height="770"
        loading="lazy"
      />
    </figure>

    <h2>What a friend sees</h2>
    <p>
      The link opens your list with a photo, price and store link for each item. A friend taps
      <strong>I'll get this</strong>, adds a name and a note if they want, and the item comes off the
      list for everyone else. Nobody needs an account.
    </p>

    <h2>What you get</h2>
    <ul>
      <li>A notification when someone claims a gift.</li>
      <li>A daily price check on each saved item, with a notification when a price drops.</li>
      <li>Your list and your family's names stay on your server.</li>
    </ul>

    <h2>Set up</h2>
    <p>On a machine with Docker:</p>
    <pre><code>{install}</code></pre>
    <p>
      Open <code>http://&lt;server&gt;:8080</code>, create your account, add items, then go to Settings → Sharing and set the list
      to Public. The <a href="https://github.com/armanckeser/wishlist#readme" rel="noopener">README</a>
      covers the app stores for Umbrel, CasaOS, Cosmos, Runtipi and Portainer.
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
    margin: 0 auto;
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
