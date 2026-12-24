# Database Schema & Mongoose Conventions

All Phase 1 and Phase 2 organization-owned collections use `createTenantSchema()` (`src/lib/db/base-schema.ts`), enforcing mandatory immutable `organizationId`, `timestamps: true`, `createdBy`/`updatedBy`/`deletedAt`, and leading `{ organizationId: 1, ... }` compound indexes.

---

## Phase 1 Collections
- `users` (`UserModel`)
- `organizations` (`OrganizationModel`)
- `roles` (`RoleModel`)
- `memberships` (`MembershipModel`)
- `invitations` (`InvitationModel`)
- `auditlogs` (`AuditLogModel`)

---

## Phase 2 Collections (`src/modules/farms/models/`)

### 1. `farms` (`FarmModel` — `farm.model.ts`)
- **Fields**: `organizationId`, `name`, `code`, `farmType` (`crop | horticulture | greenhouse | mixed | orchard | livestock`), `status` (`active | inactive | fallow | archived`), `totalArea` (`value`, `unit`), `totalAreaHectares`, `location` (`addressLine1/2`, `city`, `state`, `postalCode`, `country`, `climateZone`, `coordinates { latitude, longitude }`), `managerMembershipId`, `managerUserId`, `ownership` (`type`, `ownerEntityName`, `leaseProvider`, `leaseReference`, `leaseStartDate`, `leaseEndDate`, `annualLeaseCost`, `currency`), `coverImage`, `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, code: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, status: 1, farmType: 1 }`
  - `{ organizationId: 1, managerUserId: 1 }`

### 2. `plots` (`PlotModel` — `plot.model.ts`)
- **Fields**: `organizationId`, `farmId` (ref `Farm`, required), `name`, `code`, `area` (`value`, `unit`), `areaHectares`, `soilType`, `status` (`available | cultivated | fallow | maintenance | retired`), `irrigationType`, `boundaries` (`description`, `shapeType`, `coordinates[]`, `elevationMeters`, `slopePercent`), `gpsCenter`, `ownership`, `utilizationHistory[]` (`periodLabel`, `usageType`, `cropOrActivity`, `startedAt`, `endedAt`, `yieldSummary`, `notes`, `recordedBy`, `recordedAt`), `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, farmId: 1, code: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, farmId: 1, status: 1 }`
  - `{ organizationId: 1, soilType: 1 }`

### 3. `soilrecords` (`SoilRecordModel` — `soil-record.model.ts`)
- **Fields**: `organizationId`, `farmId` (ref `Farm`), `plotId` (ref `Plot`, nullable), `testedAt`, `sampleCode`, `labName`, `sampleDepthCm`, `soilType`, `phLevel`, `organicMatterPercent`, `fertility` (`nitrogenPpm`, `phosphorusPpm`, `potassiumPpm`, `cec`, `ecDsM`, `moisturePercent`, `fertilityRating`), `recommendations`, `notes`.
- **Indexes**: `{ organizationId: 1, farmId: 1, testedAt: -1 }`, `{ organizationId: 1, plotId: 1, testedAt: -1 }`.

### 4. `watersources` (`WaterSourceModel` — `water-source.model.ts`)
- **Fields**: `organizationId`, `farmId` (ref `Farm`), `plotIds[]` (ref `Plot`), `name`, `sourceType` (`borewell | river | canal | reservoir | rainwater_harvest | municipal | pond | spring`), `status` (`operational | seasonal | maintenance | depleted | decommissioned`), `capacity`, `flowRate`, `waterQuality` (`ph`, `tdsPpm`, `salinityStatus`, `lastTestedAt`), `gpsLocation`, `permitNumber`, `notes`.
- **Indexes**: `{ organizationId: 1, farmId: 1, status: 1 }`, `{ organizationId: 1, sourceType: 1 }`.

### 5. `landdocuments` (`LandDocumentModel` — `land-document.model.ts`)
- **Fields**: `organizationId`, `farmId` (ref `Farm`), `plotId` (ref `Plot`, nullable), `title`, `category` (`deed | lease_agreement | survey_map | soil_report | water_permit | farm_photo | plot_photo | other`), `file` (`url`, `key`, `provider`, `mimeType`, `sizeBytes`, `originalFilename`), `issuedAt`, `expiresAt`, `notes`.
- **Indexes**: `{ organizationId: 1, farmId: 1, category: 1 }`, `{ organizationId: 1, plotId: 1 }`.
