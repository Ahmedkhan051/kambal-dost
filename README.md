# 🧣 Kambal Dost — Blanket Drive Coordinator

**Winter Hacks · Bharat Builds Tour (WeMakeDevs × AWS Builder Center)**
Built by **Ahmed Khan**, Mumbai · Final-year B.Sc. Computer Science, Maharashtra College

> *Har gali, har kambal — sahi jagah, sahi time.*
> (Every lane, every blanket — the right place, at the right time.)

---

## The problem

Every winter, blanket drives run on goodwill — and on chaos.

A volunteer spots families sleeping under a flyover and drops the location in a
WhatsApp group. Someone else maintains a spreadsheet. A third person has a
notebook. By distribution night:

- **Two teams reach the same spot** while another spot gets nothing.
- Nobody knows **how many blankets are still pending** in which area.
- The route lives in **scattered chat messages**, so a new volunteer can't
  just pick up an area and go.
- There is **no live count** of needed vs. delivered, so organisers can't
  tell donors or the team how the drive is going.

The people doing the hardest work — volunteers on cold streets at night —
get the worst tools. Kambal Dost fixes the coordination layer.

## The solution

A mobile-first web app that a volunteer can use with one hand, in
Hindi-English friendly language:

| Feature | What it does |
|---|---|
| ➕ **Add delivery point** | Name, area (ilaaka), landmark address, blankets needed, priority (High/Medium/Low), optional phone |
| 📍 **Area-wise grouping** | Points auto-group by area — one volunteer takes Malad, another Andheri |
| 📊 **Live dashboard** | Total points, blankets needed, delivered, pending + progress bar |
| ✅ **Delivered tracking** | One tap marks a point delivered (or back to pending); dashboard updates instantly |
| 💬 **WhatsApp route share** | One tap sends the pending route (whole drive or a single area) to the volunteer group |
| 📋 **Copy route text** | Same route as plain text for any app |
| 🔍 **Search & filters** | Search name/area/address; filter by status and priority |
| ✏️ **Edit / delete** | Fix mistakes on the spot |
| 💾 **Offline-friendly** | Demo build persists in `localStorage` — works at a distribution spot with poor network |
| 👤 **Volunteer assignment** | Har point par volunteer assign karo, volunteer-wise filter bhi |
| 🧺 **Stock inventory** | Total stock input, remaining = stock − delivered, low-stock warning jab pending se kam bache |
| 🚨 **Urgent alerts** | High-priority pending points alag section mein sabse upar |
| 📊 **Area progress chart** | Har area ki CSS progress bar — delivered/total + % |
| ⬇ **Export CSV** | Saara data CSV download; sample data import/reset bhi |
| 🧭 **Route order suggestion** | Pending points numbered order mein — high priority pehle, phir area-wise |
| 🧾 **Delivery proof + time** | Delivered mark par proof note + date/time stamp card par |
| 🌐 **Hindi/English toggle** | Main headings/buttons ek tap mein हिंदी / English |
| 🖨 **Print route sheet** | Print-friendly route sheet — secondary **🧰 Tools** section mein (CSV export + load sample data ke saath), main screen saaf rehti hai |
| 🗺️ **Google Maps route** | "Open Route in Maps" — top 8 pending points (priority, phir area) ka multi-stop Google Maps directions link, bina API key ke. Har card par 📍 Maps pin (address + area + Mumbai), aur Maps link WhatsApp route message mein bhi jata hai |
| 🌙 **Live night temperature** | Header strip mein Mumbai ki aaj raat ki minimum temperature (Open-Meteo free API, no key). 18°C se neeche ho toh urgent alerts highlight + stock warning zor se dikhta hai; offline ho toh graceful fallback message |
| 🇮🇳 **Hindi-English labels** | "Delivered ho gaya", "Abhi baki hai" — language volunteers actually speak |

Sample Mumbai data (Dadar TT, Bandra Terminus, Kurla West, CSMT, Andheri Station, Malad East, Parel) is
pre-loaded so judges can try everything immediately. *Sample points are
fictional demo data.*

## AWS architecture

```
                 ┌────────────────────────────┐
   Volunteer ───▶│  Amazon CloudFront (HTTPS) │
   (mobile)      └─────────────┬──────────────┘
                               │ static site
                 ┌─────────────▼──────────────┐
                 │  Amazon S3 (index.html)    │
                 └────────────────────────────┘

   App (fetch) ──▶ API Gateway (HTTP API)
                        │
          ┌─────────────┼──────────────┬─────────────┐
          ▼             ▼              ▼             ▼
     Lambda         Lambda         Lambda        Lambda
     GET /points    POST /points   PUT /points/{id}  DELETE /points/{id}
          └─────────────┴──────┬───────┴─────────────┘
                               ▼
                    Amazon DynamoDB (PointsTable)
                    partition key: id · on-demand billing
```

- **S3 + CloudFront** host the single-page app with HTTPS and caching —
  important for volunteers on slow mobile networks.
- **API Gateway (HTTP API) + Lambda** (Node.js 20, one function per route,
  real handler code in [`src/handlers.js`](src/handlers.js) with input
  validation and friendly error messages).
- **DynamoDB** (pay-per-request) stores delivery points so every volunteer's
  phone sees the same live list. At drive scale (hundreds of points) a
  single Scan for the list view is simple and effectively free.
- Everything is defined as infrastructure-as-code in
  [`template.yaml`](template.yaml) (AWS SAM).

**Honest status:** the AWS SAM backend (SAM template + Lambda handlers) is
complete and deploy-ready. A live deploy was attempted on 19 Dec 2026, but
AWS blocked S3/CloudShell because the account setup is incomplete — adding
and verifying a payment method is required first, and activation can take up
to 24 hours. So the demo build shipped for judging runs standalone with
`localStorage` persistence, live temperature from the free Open-Meteo API,
and Google Maps route links — it works anywhere with zero setup. Wiring the
front-end to the deployed API is swapping the small store functions in
`index.html` (`loadPoints` / `savePoints`) for `fetch()` calls — the data
shape is identical on both sides.

## How to run

### Option A — just open it (demo)
Open `index.html` in any browser. That's it. No build step, no server.
Or serve it locally:

```bash
cd kambal-dost
python3 -m http.server 8000
# open http://localhost:8000
```

### Option B — deploy on AWS (SAM)

Prerequisites: AWS account + [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html) configured.

```bash
cd kambal-dost
sam build
sam deploy --guided        # first time; accept defaults, note the outputs
```

Then upload the front-end to the bucket from the stack outputs:

```bash
aws s3 cp index.html s3://<WebsiteBucketName>/index.html
```

Open the `CloudFrontUrl` output. The API base URL is in the `ApiUrl` output
(`GET/POST {ApiUrl}/points`, `PUT/DELETE {ApiUrl}/points/{id}`).

> Cost note: at hackathon/drive scale this sits inside the AWS Free Tier /
> a few rupees — DynamoDB on-demand, Lambda per-request, S3 + CloudFront for
> one HTML file.

## Project structure

```
kambal-dost/
├── index.html        # Complete app (HTML + CSS + JS, self-contained)
├── template.yaml     # AWS SAM: S3, CloudFront, API Gateway, Lambda, DynamoDB
├── src/
│   └── handlers.js   # Lambda handlers with validation (list/create/update/delete)
├── writeup.md        # Submission write-up
├── demo-script.md    # Under-3-minute demo video script
└── README.md         # You are here
```

## How this maps to the judging criteria

| Criterion | Kambal Dost |
|---|---|
| **Idea & impact** | Solves a real winter problem: blanket drives lose blankets and volunteers to bad coordination. One clear user (the night volunteer), one clear moment (distribution night), immediate usefulness this season. |
| **Built on AWS** | S3 + CloudFront hosting, API Gateway + Lambda backend, DynamoDB storage — all as SAM infrastructure-as-code, with working handler code, validation, and least-privilege policies per function. |
| **Design & usability** | Mobile-first, one-hand use, big tap targets, Hindi-English labels, area grouping that mirrors how volunteers actually split work, WhatsApp sharing where teams already coordinate. |
| **Execution** | Fully working end-to-end in the demo build: add/edit/delete, volunteer assignment + filter, stock inventory with low-stock warning, urgent alerts, area progress chart, suggested route order, delivery proof + timestamp, CSV export, Hindi/English toggle (56 labels dono language mein), print route sheet (Tools section mein), Google Maps multi-stop route + per-card Maps pin, live Mumbai night temperature with cold-night urgent/stock highlighting and offline fallback, delivered tracking, dashboard, search/filters, WhatsApp (Maps link ke saath) + copy route, persistence across refresh. No dead buttons. |
| **Demo video** | Script in `demo-script.md` shows the full story in under 3 minutes: problem → add point → area route → WhatsApp share → delivered → dashboard. |

## Roadmap (after Winter Hacks)

- Wire the front-end to the deployed API + add volunteer login (Amazon Cognito)
- Full map view of points (Amazon Location Service) with nearest-volunteer assignment — Google Maps route links already ship in the demo
- Photo proof of delivery stored in S3
- Donor view: live "blankets delivered tonight" counter for social sharing
- Multi-drive support for NGOs running parallel drives across cities

## A note on dignity

Kambal Dost coordinates *places and counts*, not people's identities. Points
are described by location ("flyover families", "hospital gate"), phone numbers
are optional, and sample data is fictional. Pehle izzat, phir kambal —
dignity first, then the blanket. ❤️

