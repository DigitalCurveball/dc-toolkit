// A Sätteri hast plugin (Astro 7's Markdown processor) for Markdown content: replaces each
// mailto: link with the form EmailLink renders (the address split across data-user and
// data-domain, the text "name [at] domain"), so an address written in Markdown never appears in
// the page's HTML either. The page must load dc-toolkit/email-links, which joins the halves back
// into a working link in the browser.
//
// It handles links only, which is what Markdown makes of <name@domain>. An address typed as
// plain text would pass through untouched, so write addresses in Markdown as <name@domain>.
//
// In a site's astro.config.mjs, with @astrojs/markdown-satteri as a direct dependency:
//   markdown: { processor: satteri({ hastPlugins: [emailLinks] }) }

/** @type {import('satteri').HastPluginDefinition} */
export default {
  name: 'email-links',
  element: {
    filter: ['a'],
    visit(node, ctx) {
      const href = String(node.properties?.href ?? '');
      if (!href.startsWith('mailto:')) return;
      const [user, domain] = href.slice('mailto:'.length).split('@');
      ctx.replaceNode(node, {
        type: 'element',
        tagName: 'a',
        properties: { dataUser: user, dataDomain: domain },
        children: [{ type: 'text', value: `${user} [at] ${domain}` }],
      });
    },
  },
};
