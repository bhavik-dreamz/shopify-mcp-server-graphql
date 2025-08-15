## AI Agent Quick Guide (Project-Specific)

### 1. Architecture
- Two MCP servers (TypeScript, ESM): `src/index.ts` (simple demo) and `src/shopify-mcp.ts` (Shopify features).
- Each wraps an `@modelcontextprotocol/sdk` `Server` with stdio transport; class pattern: ctor → set handlers → `run()`.
- Build artifacts & type declarations in `build/` via `tsc` (no bundler).

### 2. Key Scripts / Workflow
- Build: `npm run build` (compiles all TS to `build/`).
- Run simple server: `npm start` (needs prior build or watch).
- Dev loop: `npm run watch` (tsc --watch) + separate terminal running built server.
- Shopify server fast run: `npm run start-shopify` (executes `src/shopify-mcp.js` directly; ensure compiled or adjust if refactoring file name/output).

### 3. Tool Definition Pattern
- Declare schemas in `ListToolsRequestSchema` handler array, implement logic in `CallToolRequestSchema` switch (same file).
- Response shape: `{ content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] }` (or brief text for trivial tools).
- Use `McpError` for validation (`ErrorCode.InvalidParams`) or external failures (`InvalidRequest` / `InternalError`).

### 4. Shopify Conventions (`src/shopify-mcp.ts`)
- Required env: `SHOPIFY_SHOP_DOMAIN`, `SHOPIFY_ACCESS_TOKEN`; optional `SHOPIFY_API_VERSION` (default 2024-01). Checked by `validateConfig()`.
- Central GraphQL helper: `shopifyGraphQL()` (always use; raises `McpError` if `json.errors`).
- Product retrieval priority: id → handle → title; title fallback does fuzzy ranking (Levenshtein) with threshold 0.5.
- Summary vs detail: `formatGraphQLProduct` (search) vs `normalizeFullProduct` (detail with variants, metafields, collections, inventory synthesis).
- Always strip HTML for user-facing summaries via `stripHtml`.

### 5. Adding a Tool (Example)
Schema snippet (in list): `{ name: 'shopify_get_collections', inputSchema: { type:'object', properties:{ limit:{ type:'number', default:10 } } } }`.
Switch branch:
```ts
case 'shopify_get_collections': {
  const { limit = 10 } = args;
  const data = await this.shopifyGraphQL(`query($first:Int!){collections(first:$first){edges{node{id handle title}}}}`, { first: limit });
  return { content: [{ type: 'text', text: JSON.stringify(data.collections.edges.map(e=>e.node), null, 2) }] };
}
```

### 6. Error / Response Rules
- Never leak raw stack; wrap in `McpError` or return structured `{ success:false, error:message }` (pattern visible in several handlers).
- Always pretty-print JSON with two-space indent.

### 7. Security / Safety
- Only calculator uses `eval`; input sanitized by regex `[^0-9+\-*/().\s]`. Do not reuse `eval` elsewhere.
- Avoid string interpolation for GraphQL user inputs; pass variables object.

### 8. Resources Pattern
- List in `ListResourcesRequestSchema`; serve via `ReadResourceRequestSchema` switch (see `test://info`, `test://sample-data`). Keep `uri` stable & unique.

### 9. Common Pitfalls
- Forgetting dual update (schema list + switch) → "Unknown tool".
- Missing env vars → early `validateConfig()` failure before network call.
- Repeating GraphQL fragments instead of embedding minimal inline fragment.
- Not escaping single quotes in title search (handled already by `.replace(/'/g, "\\'")`).

### 10. Quick Diagnostics
- Product search/logic uses `searchShopifyProducts`; ensure category filter formats `AND (product_type:... OR tag:...)`.
- Fuzzy match similarity score < 0.5 triggers not-found error.

Provide feedback (section # + change) to refine these instructions.
