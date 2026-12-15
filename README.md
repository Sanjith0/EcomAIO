# EcomAIO · Commerce Manager

Commerce Manager follows one shipping day at Ridgeline Supply, a fictional outdoor brand selling on Amazon, Walmart and TikTok Shop. Watch the 54-second walkthrough or open the workspace to make the decisions yourself. The same sample ledger drives the video scenes, shipping estimates, packing queue and dispatch planner.

**Demo only.** The replay cannot approve anything in the workspace. The app has no backend, credentials or account connections. It cannot buy labels, place an order, notify a phone, contact or pay a creator, or change a real calendar. Refresh the page or choose **Reset demo** to start over.

## Present the story

Select **Play demo** or start at a chapter. Each chapter has a shortcut to the corresponding workspace. From inside the workspace, **Watch demo** or **Watch outreach** reopens the player. Choose **Back to workspace** to resume your edits.

| Start | Scene                                                   | Try it yourself                                                   |
| ----- | ------------------------------------------------------- | ----------------------------------------------------------------- |
| 0:00  | One TikTok Shop video drives 48 sample orders.          | Inspect Maya’s affiliate receipts.                                |
| 0:07  | Four Liveswarm cursors shortlist different creators.    | Filter by past winners or competitor mentions.                    |
| 0:15  | Each scout drafts a pitch tied to a specific video.     | Edit, approve and reopen a draft. Approval never sends it.        |
| 0:29  | The store can save $50.46 for one extra day in transit. | Play the carton cutaway and compare all four quotes.              |
| 0:42  | The approved parcel joins the second Palisade trip.     | Open the load planner and review the held order to see it appear. |

Use **Space** or **K** to toggle playback, **←** and **→** to seek five seconds, **F** for full screen, **M** to mute an available soundtrack and **Esc** to return. Scrubbing, pausing, replaying or reaching the end does not write to the ledger. The background clip starts paused when reduced motion is enabled.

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
- [src/studio/story.js](src/studio/story.js) defines the five chapters and the read-only replay scenario. [Stage.jsx](src/studio/Stage.jsx) renders a given timestamp; [Theater.jsx](src/studio/Theater.jsx) owns playback and navigation.
- [src/studio/liveswarm.js](src/studio/liveswarm.js) and [LiveSwarm.jsx](src/studio/LiveSwarm.jsx) adapt the [Liveswarm plugin overlay](https://github.com/liveswarm/liveswarm/tree/1e6e1bdf64800cbe3ba5c4c025fc4241059f0f44/liveswarm/plugin/overlay) for deterministic replay. Cursor paths, click rings, trails, tethers and label placement use the player clock instead of live agent events. See the [MIT notice](public/licenses/liveswarm.txt).
- [src/prospects.js](src/prospects.js) supplies the four sample profiles for both the film and [CreatorDesk.jsx](src/CreatorDesk.jsx). The editable drafts are stored only in the current tab’s memory.
- [src/cargo.js](src/cargo.js) tries carton rotations and carrier groupings. [src/LoadDiagram.jsx](src/LoadDiagram.jsx) renders the resulting placements.
- [src/main.jsx](src/main.jsx) owns navigation and in-memory state. [src/Review.jsx](src/Review.jsx) handles approvals, and [src/Guide.jsx](src/Guide.jsx) provides the walkthrough and rule-based answers for **Ask Perplexity**.
- [test/](test/) contains regression tests for the ledger, routing, chapter boundaries and cursor behavior. No browser or live services are required to run them. [FLOWS.md](FLOWS.md) covers the interactive checks.

## Working with Git

Start changes on a branch from an up-to-date `main`. Run `npm run check` before committing and include `package-lock.json` when dependencies change. Keep generated builds, private assets, credentials and real order exports out of Git.

The standalone repository build uses Inter and Geist Mono, the EcomAIO label, animated stills and the same seekable scenes. It runs without the private preview’s video, audio, brand assets or fonts. Only optimized fictional demo artwork is included in [public/studio](public/studio). Bundled dependency notices are in [public/licenses](public/licenses). Service names identify simulated workflows, not live integrations or endorsements.
