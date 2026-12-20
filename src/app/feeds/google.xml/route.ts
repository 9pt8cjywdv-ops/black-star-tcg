import { cacheLife } from "next/cache";
import { absolute, activeProducts, availability, BRAND, condition, rand } from "@/lib/seo";

const x = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

async function feed() {
  "use cache";
  cacheLife("hours");
  const items = (await activeProducts())
    .filter((p) => p.imageUrl)
    .map((p) => {
      const avail = availability(p);
      return `<item>
<g:id>${x(p.id)}</g:id>
<g:title>${x(p.name.slice(0, 150))}</g:title>
<g:description>${x((p.description || `${p.name}${p.setName ? `, ${p.setName}` : ""}. Shipped from Centurion by Pudo locker or PostNet.`).slice(0, 5000))}</g:description>
<g:link>${x(absolute(`/product/${p.slug}`))}</g:link>
<g:image_link>${x(absolute(p.imageUrl!))}</g:image_link>
<g:availability>${avail}</g:availability>${avail === "preorder" && p.releaseDate ? `\n<g:availability_date>${x(p.releaseDate)}T00:00+02:00</g:availability_date>` : ""}
<g:price>${rand(p.priceCents)} ZAR</g:price>
<g:condition>${condition(p)}</g:condition>
<g:brand>${x(BRAND[p.game] ?? p.game)}</g:brand>
<g:identifier_exists>no</g:identifier_exists>
<g:google_product_category>3793</g:google_product_category>
<g:product_type>${x(p.type)}</g:product_type>
</item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>Black Star TCG</title>
<link>${x(absolute("/"))}</link>
<description>Pokémon, One Piece and Dragon Ball cards from Black Star TCG, South Africa</description>
${items}
</channel>
</rss>`;
}

/** Product feed for Google Merchant Center (free listings in Google Shopping). */
export async function GET() {
  return new Response(await feed(), { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
