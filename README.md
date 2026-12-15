# EcomAIO · Commerce Manager

Commerce Manager is an interactive demo of one shipping day at Ridgeline Supply, a fictional store selling on Amazon, Walmart and TikTok Shop. Start with a held shipping quote, approve a replacement, and see the new label flow through the dashboard, packing queue and delivery schedule.

**Demo only.** Orders, quotes, creators and schedules are sample data. The app has no backend, account connections or API keys. It cannot buy labels, submit an order, send a notification, contact a creator or change a calendar. Refresh the page or choose **Reset demo** to start over.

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

## Try the demo

1. Open **High shipping cost** on the overview. Order #10482 is on hold, so the quoted label is not in booked spend. Compare transit times and prices, then choose **Phone preview** to try the app or text approval.
2. Approve the sample UPS rate. The order enters the packing queue, booked spend increases by one label, and the second dispatch trip gains one parcel. FBA orders count toward sales but never enter local packing or postage totals.
3. In **Shipping rates**, try one carton versus several for three items. Compare postage plus materials and inspect the green outline around the cheapest carrier. **Packing supplies** shows the whole-bundle Uline draft for review.
4. Open **Dispatch planner**. Select a manifest row to locate its carton, change the vehicle settings, or adjust the packing pace under **Team calendar**. The plan uses an editable rectangular cargo area and a packing heuristic, not a measured capacity or live road routing.
5. In **TikTok growth**, inspect an affiliate video, compare its receipts with paid attribution, and shortlist a creator in **Creator Scout**. An order can credit both a video and an ad without counting twice in store sales.

## Where to make changes

- [src/model.js](src/model.js) generates the sample ledger for a fixed date and calculates label costs, carton choices, supply reservations, attribution and schedules.
- [src/cargo.js](src/cargo.js) tries carton rotations and carrier groupings. [src/LoadDiagram.jsx](src/LoadDiagram.jsx) renders the resulting placements.
- [src/main.jsx](src/main.jsx) owns navigation and in-memory state. [src/Review.jsx](src/Review.jsx) handles approvals, and [src/Guide.jsx](src/Guide.jsx) provides the walkthrough and rule-based answers for **Ask Perplexity**.
- [test/](test/) contains regression tests for the shared data model. No browser or live services are required to run them.

## Working with Git

Start changes on a branch from an up-to-date `main`. Run `npm run check` before committing and include `package-lock.json` when dependencies change. Keep generated builds, private assets, credentials and real order exports out of Git.

The repository build uses Inter and Geist Mono through Fontsource, with a text workspace label instead of a proprietary wordmark. Bundled dependency notices are in [public/licenses](public/licenses). Service names identify simulated workflows, not live integrations or endorsements.
