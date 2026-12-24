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


---

## Phase 3 Collections (`src/modules/crops/models/` & `src/modules/cultivation/models/`)

### 1. `crops` (`CropModel` — `crop.model.ts`)
- **Fields**: `organizationId`, `name`, `code`, `scientificName`, `category` (`cereal | vegetable | fruit | pulse | oilseed | fiber | spice | forage | plantation | other`), `status` (`active | inactive | archived`), `description`, `configuration` (`defaultDurationDays`, `idealPhMin`, `idealPhMax`, `idealTempMinC`, `idealTempMaxC`, `waterRequirementLevel`, `spacingRowCm`, `spacingPlantCm`, `defaultYieldPerHectare`, `yieldUnit`, `supportsTransplanting`, `recommendedSoilTypes[]`), `defaultLifecycleTemplateId`, `imageUrl`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, code: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, category: 1, status: 1 }`

### 2. `cropvarieties` (`CropVarietyModel` — `crop-variety.model.ts`)
- **Fields**: `organizationId`, `cropId` (ref `Crop`), `name`, `code`, `maturityDays`, `expectedYieldPerHectare`, `yieldUnit` (`kg | tonnes | lbs | bushels | crates`), `seedRatePerHectareKg`, `diseaseResistance`, `qualityTraits`, `status` (`active | discontinued`), `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, cropId: 1, code: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, cropId: 1, status: 1 }`

### 3. `croplifecycletemplates` (`CropLifecycleTemplateModel` — `crop-lifecycle-template.model.ts`)
- **Fields**: `organizationId`, `cropId` (ref `Crop`), `name`, `description`, `isDefault`, `stages[]` (`order`, `stageKey`, `name`, `description`, `estimatedDurationDays`, `offsetStartDay`, `isRequired`, `checklistItems[]`).
- **Indexes**:
  - Unique partial `{ organizationId: 1, cropId: 1, name: 1 }` where `{ deletedAt: null }`

### 4. `cultivationcycles` (`CultivationCycleModel` — `cultivation-cycle.model.ts`)
- **Fields**: `organizationId`, `farmId`, `plotId`, `cropId`, `varietyId`, `lifecycleTemplateId`, `name`, `code`, `seasonLabel`, `startDate`, `expectedHarvestDate`, `actualHarvestDate`, `cultivatedArea` (`value`, `unit`), `cultivatedAreaHectares`, `expectedYield` (`quantity`, `unit`), `actualYield` (`quantity`, `unit`), `managerMembershipId`, `managerUserId`, `status` (`planned | active | harvest_ready | harvested | completed | cancelled`), `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, code: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, farmId: 1, status: 1 }`
  - `{ organizationId: 1, plotId: 1, status: 1 }`
  - `{ organizationId: 1, cropId: 1, startDate: -1 }`

### 5. `cultivationstages` (`CultivationStageModel` — `cultivation-stage.model.ts`)
- **Fields**: `organizationId`, `cultivationCycleId` (ref `CultivationCycle`), `order`, `stageKey`, `name`, `description`, `status` (`pending | in_progress | completed | skipped`), `isRequired`, `plannedStartDate`, `plannedEndDate`, `actualStartDate`, `actualEndDate`, `checklistItems[]` (`label`, `completed`), `notes`.
- **Indexes**:
  - `{ organizationId: 1, cultivationCycleId: 1, order: 1 }`
  - `{ organizationId: 1, cultivationCycleId: 1, status: 1 }`

### 6. `cultivationactivities` (`CultivationActivityModel` — `cultivation-activity.model.ts`)
- **Fields**: `organizationId`, `cultivationCycleId`, `stageId` (nullable), `farmId`, `plotId`, `cropId`, `activityType` (`planting | fertilizer | pesticide | irrigation | inspection | disease_observation | growth_measurement | other`), `title`, `performedAt`, `performedByUserId`, `performedByName`, `details` (planting, agrochemical dosage, irrigation, growth, disease severity), `notes`.
- **Indexes**:
  - `{ organizationId: 1, cultivationCycleId: 1, performedAt: -1 }`
  - `{ organizationId: 1, activityType: 1, performedAt: -1 }`


---

## Phase 4 Collections (`src/modules/tasks/models/`)

### 1. `fieldtasks` (`FieldTaskModel` — `field-task.model.ts`)
- **Fields**: `organizationId`, `title`, `code`, `description`, `category` (`land_preparation | planting | fertilization | pesticide | irrigation | scouting | inspection | disease_observation | growth_measurement | maintenance | harvest_prep | other`), `priority` (`low | medium | high | urgent`), `status` (`draft | pending | assigned | in_progress | completed | verified | rejected | cancelled`), `farmId`, `plotId`, `cultivationCycleId`, `cultivationStageId`, `linkedCultivationActivityId`, `assigneeMembershipId`, `assigneeUserId`, `assigneeName`, `supervisorMembershipId`, `supervisorUserId`, `supervisorName`, `assignedAt`, `assignedByUserId`, `dueDate`, `scheduledStartAt`, `startedAt`, `completedAt`, `verifiedAt`, `estimatedDurationHours`, `actualDurationHours`, `checklistItems[]`, `completionRecord` (`summary`, `workerNotes`, `problemsEncountered`, `materialsUsed`, `weatherNotes`, `activityDetails`, `submittedAt`, `submittedByUserId`), `verificationRecord` (`decision`, `supervisorNotes`, `rejectionReason`, `reviewedByUserId`, `reviewedByName`, `reviewedAt`), `problemReports[]`, `attachments[]`, `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, code: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, status: 1, priority: 1, dueDate: 1 }`
  - `{ organizationId: 1, assigneeUserId: 1, status: 1, dueDate: 1 }`
  - `{ organizationId: 1, farmId: 1, plotId: 1, dueDate: 1 }`
  - `{ organizationId: 1, cultivationCycleId: 1, status: 1 }`

### 2. `taskhistories` (`TaskHistoryModel` — `task-history.model.ts`)
- **Fields**: `organizationId`, `taskId` (ref `FieldTask`), `eventType` (`created | updated | assigned | reassigned | status_changed | submitted_for_verification | verified | rejected | cancelled | attachment_added | attachment_removed | problem_reported | cultivation_activity_synced`), `fromStatus`, `toStatus`, `fromAssigneeUserId`, `toAssigneeUserId`, `actorUserId`, `actorName`, `comment`, `metadata`, `occurredAt`.
- **Indexes**:
  - `{ organizationId: 1, taskId: 1, occurredAt: -1 }`
  - `{ organizationId: 1, eventType: 1, occurredAt: -1 }`
