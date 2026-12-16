# EcomAIO · Commerce Manager

Follow a sample order from packing to dispatch at Ridgeline Supply, a fictional store selling on Amazon, Walmart and TikTok Shop. **Store overview** opens with sales and label spend above an interactive Box finder. The same order, box choice and approval status follow you across the workspace.

Everything runs in browser memory. No seller accounts or API keys are required. The demo cannot buy labels, place orders, send messages, pay creators or update a calendar. Refresh or choose **Reset demo** to restore the sample day.

## Try order #10482

1. On **Overview**, inspect the two Trail Coolers going to Denver. This Amazon merchant order is on hold: the $48.32 FedEx 2Day quote exceeds the $21.00 sample median. It is not part of today’s $1,028.52 in label spend.
2. Select **Run Liveswarm**. Four simulated pointers check the inputs, box options and carrier rates directly on the page. Pause, resume, skip to results or cancel. The comparison stops before approval.
3. In **Carrier rates**, select UPS Ground and open **Cost breakdown**. For the reserved stacked box, the $19.91 label plus $3.04 in materials totals **$22.95**.
4. Choose **Review label** or **Phone preview**. Approve the sample UPS rate, then choose **View load plan**. With default vehicle settings, #10482 is on **Trip 2**. Booked postage rises to $1,048.43 and the load plan grows from 28 to 29 parcels.

## Compare the costs

Each protected item measures 15 × 12 × 10 in and weighs 3 lb. With stacking enabled, no extra wall padding and no delivery limit, the finder compares four layouts and four services per layout.

| Inside dimensions (in) | Arrangement  | Lowest sample service | Postage | Boxes |  Total |
| ---------------------- | ------------ | --------------------- | ------: | ----: | -----: |
| 15 × 12 × 20           | Stacked      | UPS Ground            |  $19.91 | $3.04 | $22.95 |
| 15 × 24 × 10           | Side by side | FedEx Ground          |  $23.94 | $3.15 | $27.09 |
| 2 × (15 × 12 × 10)     | Separate     | USPS Ground Advantage |  $24.30 | $4.14 | $28.44 |
| 30 × 12 × 10           | End to end   | UPS Ground            |  $29.91 | $3.26 | $33.17 |

All three single-box layouts hold the same volume of product. The end-to-end carton measures 30.375 in outside, just over the demo’s 30 in cutoff. Its $29.91 postage already includes a $10 length fee. Even two separate parcels beat it by $4.73. Stacking saves **$10.22 versus end to end** or $5.49 versus two parcels, including cardboard.

The orange part of each cost bar is the length fee. Select the step chart beside the estimate for a per-label breakdown. The fictional rate model applies only the highest threshold the longest outside edge exceeds (22, 30 or 45 in). The amount varies by service. The highlighted ruler on the carton shows the corresponding inside edge.

Turn on **2 / 4 / 3 in rounding** in **Packing settings** or **Cost breakdown**. This optional experiment rounds the longest, middle and shortest exterior edges up to multiples of 2, 4 and 3 in respectively, for dimensional weight only. The dashed outline shows the size used for billing. The stack now bills at 38 lb instead of 29 lb and totals $27.36. Neither this rule nor the length fees describe a carrier’s actual policy. Fit, booked labels and dispatch use the physical carton.

Restore the reserved stack and normal settings to review the held label. Switching from FedEx 2Day to UPS Ground saves **$28.41 on the same box** and adds one business day. This is a separate comparison from the packing savings.

Select the order number to load another pending merchant order. The sidebar’s **Box finder** opens the same comparison with the queue below it. Try quantities from 1 to 12, compare stock cartons or check your own inside dimensions. Changing an estimate does not replace a reserved carton or approve a rate.

## Explore the rest of the store

- **Orders and Approvals:** inspect receipts and try a phone decision. Amazon FBA orders count toward sales but not merchant labels, packing or dispatch.
- **Packing supplies:** adjust the sample Uline draft in whole bundles. The made-to-fit box for #10482 uses no stock carton.
- **Dispatch planner:** select a manifest row, inspect the vehicle and change staffing in Team calendar. The load plan is a geometric estimate, not a vehicle capacity guarantee.
- **TikTok growth and Creator Scout:** compare affiliate and paid attribution, then run Liveswarm to prepare four unsent drafts. Editing a draft clears its approval. Rerunning preserves your edits.

All quotes, transit times, inventory and performance figures are illustrative. Before shipping, verify cushioning, packed weight, exterior dimensions, destination, carrier eligibility, delivery promise, cargo clearance and remaining payload.

## Run locally

From the repository root with Node.js 20 or later and npm:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Use `npm test` for the [Node regression suite](test/), `npm run check` for formatting checks, tests and a static build, or `npm run preview` to serve the latest build. See [FLOWS.md](FLOWS.md) for hands-on checks.

## Code map

- [App state](src/main.jsx) and the [sample ledger](src/model.js) connect [Overview](src/Overview.jsx), [Orders](src/Orders.jsx) and [Review](src/Review.jsx).
- [Packing calculations](src/packing.js) feed [Box finder](src/packing/BoxFinder.jsx). The [shared comparison state](src/packing/desk.js) guards label review; [queue logic](src/packing/queue.js) prices pending orders.
- [Cargo placement](src/cargo.js) supplies the [load diagram](src/LoadDiagram.jsx) and [dispatch schedule](src/Dispatch.jsx).
- [Creator Scout](src/CreatorDesk.jsx) uses [sample profiles](src/prospects.js) and [outreach timing](src/creator/outreach.js).

The [inline cursor layer](src/swarm/SwarmLayer.jsx) adapts the [Liveswarm plugin overlay](https://github.com/liveswarm/liveswarm/tree/1e6e1bdf64800cbe3ba5c4c025fc4241059f0f44/liveswarm/plugin/overlay), copyright (c) 2026 the Liveswarm authors, under the [MIT license](public/licenses/liveswarm.txt). See [bundled notices](public/licenses/) for other dependencies.
