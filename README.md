<div align="center">
  <img src="frontend/src/village.webp" alt="A winter shelter and a volunteer delivery van" width="760">
  <h1>WarmConnect</h1>
  <p><strong>From a spare blanket to a confirmed shelter delivery.</strong></p>
  <p>React · Vite · Node.js · Express · DynamoDB Local</p>
  <p><a href="#local-setup">Local setup</a> · <a href="#try-a-delivery">Try a delivery</a> · <a href="#matching">Matching</a> · <a href="#tests">Tests</a></p>
</div>

WarmConnect helps donors, shelters and volunteers coordinate winter relief. A shelter can request 12 blankets even when a donor offers 15. A volunteer reserves 12, leaving 3 available for another request. The dashboard counts the 12 as delivered only after the shelter confirms receipt.

## Try a delivery

After [starting the app](#local-setup), create three accounts with different email addresses. Sign out between roles or use separate browser profiles. Use fictional addresses for a demo.

| Role | Action | Expected result |
| --- | --- | --- |
| Donor | Offer 15 new blankets in Prayagraj. | 15 available |
| Shelter | Request 12 blankets in Prayagraj with Critical priority. | A new request appears in My requests |
| Volunteer | Open Matches, expand **Why this match?** and reserve 12 blankets. | 3 available, 12 reserved |
| Volunteer | Open My pickups. Select **Mark picked up**, **Start delivery**, then **Mark arrival**. | Awaiting Confirmation |
| Shelter | Open My pickups and select **Confirm receipt**. | 12 delivered, 3 available, 0 reserved |

These example totals assume an empty database. Repeat the flow for the remaining 3 blankets to see 15 delivered across 2 fulfilled requests. The public impact panel refreshes every 30 seconds and displays aggregate counts across cities.

## Matching

The matching service compares donations and requests in the same category with positive remaining quantities. It recommends the smaller of available stock and unmet demand. Expand a match to see the reasons behind it.

| Factor | Points |
| --- | --- |
| Priority | Critical 40, High 30, Medium 20, Low 10 |
| Location | 30 for the same city, ignoring case and surrounding spaces |
| Coverage | Up to 20, proportional to the fraction of the request covered |
| Waiting time | 1 per complete 6 hours, capped at 10 |

A new critical request that can be filled completely in the same city scores **90/100**. The score comes from these rules.

## Architecture

```mermaid
flowchart LR
    D[Donor] --> UI[React web app]
    S[Shelter] --> UI
    V[Volunteer] --> UI
    UI -->|HTTP and session cookie| API[Express API]
    API --> Auth[Authentication and roles]
    API --> M[Matching]
    API --> R[Reservations and pickups]
    API --> I[Impact and notifications]
    Auth --> DB[(DynamoDB Local)]
    M --> DB
    R --> DB
    I --> DB
```

- **Reservations** update supply and demand and create linked claim and pickup records in one conditional transaction. A retry with the same volunteer, idempotency key and payload returns the existing claim.
- **Handoffs** follow Assigned → Picked Up → In Transit → Awaiting Confirmation → Delivered. The assigned volunteer manages transport. The requesting shelter confirms receipt.
- **Accounts** use bcrypt password hashes and JWT cookies. Profile photos and notification read status persist in separate tables.
- **Storage** uses Users, Donations, ShelterRequests, ClaimsV2, Pickups, ProfilePhotos and NotificationReads. Older installations may also contain a legacy Claims table.

## Local setup

This project runs against DynamoDB Local. No AWS account, cloud credentials or Docker installation is needed for this setup. The following PowerShell instructions use Node.js 24, npm, Java 22 and DynamoDB Local 3.3.2.

### 1. Install dependencies

```powershell
git clone https://github.com/SnehaVerm/WarmConnect.git
Set-Location WarmConnect
npm ci --prefix frontend
npm ci --prefix backend
```

Create a local configuration from the repository root. The command preserves an existing file. If you already have one, verify the settings below.

```powershell
if (-not (Test-Path backend/.env)) {
  $secret = node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
  @("PORT=5001", "CLIENT_URL=http://localhost:5173", "JWT_SECRET=$secret", "NODE_ENV=development") |
    Set-Content -Encoding ascii backend/.env
}
```

Keep the secret out of Git. The frontend expects the API at http://localhost:5001.

### 2. Start the database in terminal 1

Download the [DynamoDB Local archive](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DynamoDBLocal.DownloadingAndRunning.html) and extract it. Adjust the path if needed. Start from the same folder on each run so the database file stays in the same location.

```powershell
Set-Location "$HOME/Downloads/dynamodb_local_latest"
java "-Djava.library.path=./DynamoDBLocal_lib" -jar DynamoDBLocal.jar -sharedDb -port 8001
```

### 3. Start the API in terminal 2

Open a terminal at the repository root. Run the table creation scripts on first setup.

```powershell
Set-Location backend
node src/config/createTables.js
node src/config/createPhotos.js
node src/config/createNotifications.js
node src/config/testDB.js
npm run dev
```

Check [API health](http://localhost:5001/api/health) and [public impact](http://localhost:5001/api/public/impact). The first checks the server. The second reads the database.

### 4. Start the frontend in terminal 3

From the repository root, run the following and open [WarmConnect](http://localhost:5173). Keep all three terminals running.

```powershell
npm --prefix frontend run dev -- --port 5173 --strictPort
```

## Tests

Run from the repository root after installing dependencies.

```powershell
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend run build
```

The 40 backend tests use the built-in Node.js test runner.

| Suite | Coverage | Tests |
| --- | --- | ---: |
| [Analytics](backend/test/impact.test.mjs) | Inventory, partial delivery, cancelled records and IST reporting | 10 |
| [Matching](backend/test/matching.test.mjs) | Eligibility, scoring, location and waiting time | 10 |
| [Pickups](backend/test/pickup.test.mjs) | Allowed transitions, ownership and invalid actions | 10 |
| [Allocation](backend/test/allocation.test.mjs) | Quantity bounds, retries and conflict handling | 10 |

Pickup and allocation tests mock database calls. They check the writes the service prepares. A separate integration test with simultaneous reservations is needed to verify contention against a running database.

## Scope

This is a local development project. Pickup progress reflects actions recorded by participants. It does not track GPS coordinates. The current implementation scans several tables for reporting and notifications. A larger deployment would need indexed access patterns, data retention policies and a separate deployment configuration.

Built by [Sneha Verma](https://github.com/SnehaVerm).
