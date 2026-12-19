# Kambal Dost — Submission Write-up

**Winter Hacks · Bharat Builds Tour (WeMakeDevs × AWS Builder Center)**
**Builder:** Ahmed Khan · Final-year B.Sc. Computer Science, Maharashtra College, Mumbai
**AWS Builder Center:** @ahmedkhan

---

## One line

Kambal Dost is a blanket-drive coordinator that helps winter volunteers get
every blanket to the right place — area-wise routes, live delivered/pending
tracking, and one-tap WhatsApp sharing, built on AWS.

## Who it's for, and the winter moment

It's 11 PM on a cold December night in Mumbai. A volunteer team has 200
blankets in a tempo and a WhatsApp group full of locations: "flyover ke
neeche 15 log", "station bridge par family hai", "hospital gate par
patients ke relatives". Three people made three different lists. Two teams
drive to the same flyover. The hospital-gate families — the highest
priority — are in a message from two days ago that nobody scrolls back to.
By 2 AM, 60 blankets are still in the tempo and nobody can say exactly
where they should have gone.

That volunteer, in that moment, is who Kambal Dost is for.

## The problem

Blanket drives don't fail for lack of blankets or lack of heart. They fail
on coordination:

1. **Scattered information** — locations live in chat messages, notebooks
   and spreadsheets that never agree.
2. **No area ownership** — without grouping by ilaaka, teams overlap in one
   area and miss another entirely.
3. **No live count** — organisers can't see needed vs. delivered vs.
   pending, so they can't redirect blankets mid-drive or report back to
   donors.
4. **Tools that don't fit the street** — desktop-first, English-only
   software is useless for a volunteer standing on a footpath at midnight.

## What I built

A mobile-first web app, in Hindi-English friendly language, that does the
whole coordination job:

- **Add delivery points** — name, area, landmark address, blankets needed,
  priority (High/Medium/Low), optional phone.
- **Area-wise grouping** — points auto-group by ilaaka with per-area totals,
  so one volunteer can own Malad and another Andheri.
- **Live dashboard** — total points, blankets needed, delivered, pending,
  and a progress bar ("Kitna ho gaya?").
- **Delivered tracking** — one tap: "Delivered ho gaya ✅". Dashboard and
  pending route update instantly.
- **WhatsApp route sharing** — one tap sends the pending route (full drive
  or a single area) to the volunteer group, formatted and readable. Copy-
  as-text works for any other app.
- **Search & filters** — by name/area/address, status, and priority, so the
  high-priority points surface first.
- **Edit/delete, sample Mumbai data, reset** — judges can try everything
  immediately; sample points are fictional.
- **Volunteer assignment + filter** — har point ka owner clear, koi overlap nahi.
- **Stock inventory** — total stock, remaining (stock − delivered), low-stock
  warning jab pending need se kam blankets bachein.
- **Urgent alerts + area progress chart** — high-priority pending sabse
  upar; har area ki progress bar delivered/total ke saath.
- **Suggested route order** — pending points numbered: high priority pehle,
  phir area-wise, taaki volunteer seedha usi order mein nikle.
- **Delivery proof + timestamp** — delivered mark par proof note aur
  date/time stamp, organiser ke paas record rehta hai.
- **Google Maps route** — "Open Route in Maps" top 8 pending points
  (priority, phir area) ka multi-stop directions link kholta hai, bina API
  key ke. Har card par Maps pin hai, aur wahi Maps link WhatsApp route
  message mein bhi jata hai — volunteer ko address type nahi karna padta.
- **Live Mumbai night temperature** — header mein Open-Meteo (free, no key)
  se aaj raat ki minimum temperature. 18°C se neeche matlab thand zyada:
  urgent alerts highlight ho jate hain aur stock warning zor pakadti hai.
  Network na ho toh app rukta nahi, fallback message dikhta hai.
- **Saaf main screen + Tools section** — CSV export, print route sheet aur
  sample-data load ek secondary 🧰 Tools section mein hain; edit/delete har
  card ke ⋯ Tools mein. Upar sirf KPIs, urgent alerts aur cards — aadhi
  raat ko ek haath se chalane ke liye. Hindi/English toggle ke 56 labels
  dono language mein complete hain.
- **Offline-friendly demo** — data persists in the browser, so the app
  keeps working at a distribution spot with poor network.

## How AWS fits

```
Volunteer (mobile) ──▶ CloudFront (HTTPS) ──▶ S3 (index.html)
App ──▶ API Gateway (HTTP API) ──▶ Lambda (4 functions) ──▶ DynamoDB
```

- **Amazon S3 + CloudFront** host the app with HTTPS and edge caching —
  fast even on slow mobile networks.
- **API Gateway + AWS Lambda** (Node.js 20) provide `GET/POST /points` and
  `PUT/DELETE /points/{id}`, with input validation and friendly errors
  (`src/handlers.js`).
- **Amazon DynamoDB** (on-demand) stores the points so every volunteer's
  phone sees the same live list; at drive scale this costs effectively
  nothing.
- All of it is **infrastructure-as-code** in an AWS SAM template
  (`template.yaml`) with least-privilege policies per function — deployable
  with `sam build && sam deploy --guided`.

**Honest status:** the AWS SAM backend (`template.yaml` + `src/handlers.js`:
S3 + CloudFront, API Gateway, 4 Lambda functions, DynamoDB) is complete and
deploy-ready. A live deploy was attempted on 19 Dec 2026, but AWS blocked
S3/CloudShell access because my AWS account setup is incomplete — it requires
adding and verifying a payment method first. Rather than risk the submission
deadline on account activation (AWS says it can take up to 24 hours), the
judging demo runs standalone: data persists in the browser (`localStorage`),
live Mumbai night temperature comes from the free Open-Meteo API, and routes
open in Google Maps. The front-end store functions swap directly for API
calls with an identical data shape, so wiring it to the deployed API is a
small, mechanical change once the account is activated.

## Design choices

- **Language volunteers speak:** "Abhi baki hai", "Delivered ho gaya" —
  Hindi-English labels instead of corporate English.
- **One-hand, midnight-proof UI:** big tap targets, high contrast, priority
  colours (red/amber/green) readable at a glance.
- **WhatsApp-native:** teams already coordinate there, so the route goes to
  WhatsApp instead of forcing a new habit.
- **Dignity by design:** points describe places and counts, not people's
  identities; phone numbers are optional. *Pehle izzat, phir kambal.*

## What I learned

Scoping is a feature. The winning move was not maps, login, or photos — it
was making the core loop (add point → area route → share → delivered →
dashboard) completely solid and instantly understandable. Designing the AWS
backend as small single-purpose Lambdas over one DynamoDB table also taught
me how far serverless simplicity goes: the whole backend is one template
file and one handlers file.

## What's next

Wire the front-end to the deployed API with Cognito volunteer login, add a full
map view (Amazon Location Service) with nearest-volunteer assignment
(Google Maps route links already ship), photo
proof of delivery in S3, and a public donor counter — "blankets delivered
tonight" — so one drive can inspire the next.

---

*Har gali, har kambal — sahi jagah, sahi time.* 🧣
