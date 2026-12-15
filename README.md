# EcomAIO · Commerce Manager

Commerce Manager follows one shipping day at Ridgeline Supply, a fictional outdoor brand selling on Amazon, Walmart and TikTok Shop. It opens in **Box finder**: change the order quantity, turn the packed box, lift the items and compare the cost of shipping them together or separately. Select **Play demo** for a 54-second walkthrough or **Open workspace** to explore the store.

**Demo only.** The replay cannot approve anything in the workspace. The app has no backend, credentials or account connections. It cannot buy labels, place an order, notify a phone, contact or pay a creator, or change a real calendar. Refresh the page or choose **Reset demo** to start over.

## Present the story

Select **Play demo** and use the chapter menu to jump between decisions. The shortcut in each chapter opens the corresponding comparison or workspace. From inside the workspace, **Watch demo** reopens the player and **Back to workspace** resumes your edits.

| Start | Scene                                               | Try it yourself                                                   |
| ----- | --------------------------------------------------- | ----------------------------------------------------------------- |
| 0:00  | A 15 × 12 × 10 in Trail Cooler fits one carton.     | Change the quantity from one to two.                              |
| 0:06  | Four Liveswarm cursors check four packing plans.    | Select each row, rotate the cutaway and lift the items.           |
| 0:15  | Three boxes tie on postage. The stack costs less.   | Compare four services and open the cost breakdown.                |
| 0:29  | A separate three-item order has a high label quote. | Compare the four quotes and review the proposed $50.46 saving.    |
| 0:42  | The approved parcel joins the second Palisade trip. | Open the load planner and review the held order to see it appear. |

Use **Space** or **K** to toggle playback, **←** and **→** to seek five seconds, **F** for full screen, **M** to mute an available soundtrack and **Esc** to return. Scrubbing, pausing, replaying or reaching the end does not write to the ledger. **Creator Scout → Watch outreach** opens a separate episode with four scouts drafting pitches. Return to the start of that episode to see the affiliate video.

## Compare packing plans

Use **Load order** for a sample merchant order, or set a quantity from 1 to 12. The starting example uses two protected 3 lb items, no extra padding, stacking allowed and no transit limit from Richardson, TX to Denver, CO.

| Inside dimensions (in) | Arrangement  | Lowest sample postage | Boxes |  Total |
| ---------------------- | ------------ | --------------------: | ----: | -----: |
| 15 × 12 × 20           | Stacked      |                $19.91 | $3.04 | $22.95 |
| 15 × 24 × 10           | Side by side |                $19.91 | $3.15 | $23.06 |
| 30 × 12 × 10           | End to end   |                $19.91 | $3.26 | $23.17 |
| 2 × (15 × 12 × 10)     | Separate     |                $24.30 | $4.14 | $28.44 |

The three single cartons tie on postage. The stack has 1,440 square inches of inside surface, so it uses the least material under the demo pricing rule. The $5.49 saving is against two separate shipments, not the next best single carton. Sort by **Postage** to see the tie, or **Total** to include the cartons. The green outline follows the lowest eligible value, not necessarily your selected row.

- **Made to fit** enumerates full rectangular grids in the original item orientation and all unordered combinations of those grids that cover the order. These are theoretical inside dimensions, not catalog availability. Box cost is $0.45 plus $0.0018 per square inch of inside surface. Empty weight is 0.0012 lb per square inch.
- **Stock boxes** tests four catalog sizes with their sample empty weights and per-box prices at the first bundle tier. It allows partial fills and combinations of different stock sizes. **Check a box** tests a custom inside size for the whole order. Stock and custom fits try six rotations, using one orientation per carton, not mixed rotations. Padding applies at each wall, not between items.
- **Carrier rates** compares four simulated services using one service per order. Each parcel is priced separately, billed on the greater of packed and dimensional weight rounded up to pounds. The delivery limit filters estimated transit only. **Cost breakdown** shows the exterior dimensions, billable weight, price per label, material cost and assumptions. Tape, cushioning, labor, taxes and actual carrier eligibility are not modeled.
- **Load order** excludes Amazon FBA and lists only merchant orders awaiting packing or review. Its savings compare each order against one carton per unit under the same packing settings. Testing a size does not replace reserved stock, approve a label or change spend. The three-item stock example uses a 32 × 16 × 16 in carton; the made-to-fit comparison is a different scenario.

## Run locally

Use Node.js 20 or later with npm. From a fresh checkout:

```sh
git clone https://github.com/Sanjith0/EcomAIO.git
cd EcomAIO
npm ci
npm run dev
```

Open the local address printed by Vite. No environment file is required.

| Command           | Purpose                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------ |
| `npm test`        | Run the order, packing, inventory, attribution and dispatch tests with Node's test runner. |
| `npm run build`   | Create a static build in `dist/` with relative asset paths.                                |
| `npm run preview` | Serve the latest build locally after running the build command.                            |
| `npm run format`  | Format the source, tests and project documentation.                                        |
| `npm run check`   | Check formatting, run the tests and build the app.                                         |

## Explore the workspace

1. Open **High shipping cost** on the overview. Order #10482 is on hold, so the quoted label is not in booked spend. Compare transit times and prices, then choose **Phone preview** to try the app or text approval.
2. Approve the sample UPS rate. The order enters the packing queue, booked spend increases by one label, and the second dispatch trip gains one parcel. FBA orders count toward sales but never enter local packing or postage totals.
3. In **Shipping rates**, try one carton versus several for three items. Compare postage plus materials and inspect the green outline around the cheapest carrier. **Packing supplies** shows the whole-bundle Uline draft for review.
4. Open **Dispatch planner**. With the default cargo area, choose **Vehicle** and zoom from the full Palisade into the cargo bay. Select a carton or a manifest row to locate an order. The 3D and top views work for custom dimensions too. Adjust packing pace under **Team calendar**. The plan uses an editable rectangular area and a packing heuristic, not measured capacity or live road routing.
5. In **TikTok growth**, inspect an affiliate video, compare its receipts with paid attribution and review a commission proposal. An order can credit both a video and an ad without counting twice in store sales. In **Creator Scout**, editing an approved draft returns it to review.

The sample day holds order #10482 until you choose a rate. That is why a fresh workspace shows 28 local parcels, while the replay shows 29 after approval. The example assumes protected, rotatable goods. Confirm the packed weight, cushioning, exterior carton dimensions, measured cargo clearance, remaining payload, delivery promise, origin, destination, eligible labels and current rates before making any real shipping decision.

## Where to make changes

- [src/model.js](src/model.js) generates the sample ledger for a fixed date and calculates label costs, carton choices, supply reservations, attribution and schedules.
- [src/packing.js](src/packing.js) enumerates packing plans, checks custom cartons and prices each split. [src/packing/](src/packing/) contains the interactive comparison, cost breakdown and pending order queue. [PackModel.jsx](src/studio/PackModel.jsx) draws the dimensioned cutaways.
- [boxStory.js](src/studio/boxStory.js) builds the packing episode from the same estimates as Box finder. [story.js](src/studio/story.js) supplies the outreach episode and shared read-only fulfillment scenario. [Stage.jsx](src/studio/Stage.jsx) renders a given timestamp; [Theater.jsx](src/studio/Theater.jsx) owns playback and navigation.
- [src/studio/liveswarm.js](src/studio/liveswarm.js) and [LiveSwarm.jsx](src/studio/LiveSwarm.jsx) adapt the [Liveswarm plugin overlay](https://github.com/liveswarm/liveswarm/tree/1e6e1bdf64800cbe3ba5c4c025fc4241059f0f44/liveswarm/plugin/overlay) for deterministic replay. Cursor paths, click rings, trails, tethers and label placement use the player clock instead of live agent events. See the [MIT notice](public/licenses/liveswarm.txt).
- [src/prospects.js](src/prospects.js) supplies the four sample profiles for both the film and [CreatorDesk.jsx](src/CreatorDesk.jsx). The editable drafts are stored only in the current tab’s memory.
- [src/cargo.js](src/cargo.js) tries carton rotations and carrier groupings. [src/LoadDiagram.jsx](src/LoadDiagram.jsx) renders the resulting placements.
- [src/main.jsx](src/main.jsx) owns navigation and in-memory state. [src/Review.jsx](src/Review.jsx) handles approvals, and [src/Guide.jsx](src/Guide.jsx) provides the walkthrough and rule-based answers for **Ask Perplexity**.
- [test/](test/) contains regression tests for the ledger, routing, chapter boundaries and cursor behavior. No browser or live services are required to run them. [FLOWS.md](FLOWS.md) covers the interactive checks.

## Working with Git

Start changes on a branch from an up-to-date `main`. Run `npm run check` before committing and include `package-lock.json` when dependencies change. Keep generated builds, private assets, credentials and real order exports out of Git.

The standalone repository build uses Inter and Geist Mono, the EcomAIO label, animated stills and the same seekable scenes. It runs without the private preview’s video, audio, brand assets or fonts. Only optimized fictional demo artwork is included in [public/studio](public/studio). Bundled dependency notices are in [public/licenses](public/licenses). Service names identify simulated workflows, not live integrations or endorsements.
