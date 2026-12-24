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

---

## Phase 5 Collections (`src/modules/warehouses/models/`, `src/modules/inventory/models/`, `src/modules/purchasing/models/`)

> **Policy Extension (`organizations`)**: Added `preferences.allowNegativeInventory` (`boolean`, default `false`) controlling negative stock overrides in `applyInventoryMovementTx`.
> **Audit Extension (`auditlogs`)**: Extended `resourceType` enum with `"inventory" | "warehouse" | "supplier" | "procurement"`.

### 1. `warehouses` (`WarehouseModel` — `src/modules/warehouses/models/warehouse.model.ts`)
- **Fields**: `organizationId`, `name`, `code`, `type` (`main | field_store | cold_storage | chemical_bunker | grain_silo | machinery_bay`), `status` (`active | inactive | maintenance`), `farmId` (ref `Farm`), `address`, `capacity` (`value`, `unit`), `temperatureControlled`, `targetTempC`, `managerName`, `contactPhone`, `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, code: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, status: 1, type: 1 }`

### 2. `inventorycategories` (`InventoryCategoryModel` — `src/modules/inventory/models/inventory-category.model.ts`)
- **Fields**: `organizationId`, `name`, `code`, `itemGroup` (`seeds | fertilizers | pesticides | chemicals | tools | machinery_spare_parts | packaging_materials | harvested_products`), `defaultUnit`, `trackBatches`, `trackExpiry`, `description`, `isActive`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, code: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, itemGroup: 1 }`

### 3. `inventoryitems` (`InventoryItemModel` — `src/modules/inventory/models/inventory-item.model.ts`)
- **Fields**: `organizationId`, `name`, `sku`, `categoryId` (ref `InventoryCategory`), `itemGroup`, `unit` (`kg | g | tonnes | lbs | liters | ml | units | bags | boxes | crates | packets | meters`), `description`, `minimumStockLevel`, `reorderQuantity`, `defaultWarehouseId` (ref `Warehouse`), `preferredSupplierId` (ref `Supplier`), `standardUnitCost`, `averageUnitCost`, `currency`, `trackBatches`, `trackExpiry`, `manufacturer`, `activeIngredient`, `status` (`active | inactive | discontinued`), `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, sku: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, itemGroup: 1, status: 1 }`

### 4. `inventorybatches` (`InventoryBatchModel` — `src/modules/inventory/models/inventory-batch.model.ts`)
- **Fields**: `organizationId`, `itemId` (ref `InventoryItem`), `warehouseId` (ref `Warehouse`), `supplierId`, `purchaseOrderId`, `goodsReceiptId`, `batchNumber`, `lotNumber`, `manufacturingDate`, `expiryDate`, `receivedAt`, `unitCost`, `quantityOnHand`, `status` (`available | quarantined | expired | depleted`), `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, itemId: 1, warehouseId: 1, batchNumber: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, expiryDate: 1, status: 1 }`

### 5. `inventorytransactions` (`InventoryTransactionModel` — `src/modules/inventory/models/inventory-transaction.model.ts`)
- **Fields**: `organizationId`, `transactionCode`, `transactionType` (`stock_in | stock_out | adjustment_in | adjustment_out | transfer_out | transfer_in | cultivation_consumption | goods_receipt | purchase_return`), `itemId`, `warehouseId`, `targetWarehouseId`, `batchId`, `quantityDelta`, `quantityAbs`, `balanceBefore`, `balanceAfter`, `unitCost`, `totalValue`, `referenceType` (`manual | purchase_order | goods_receipt | cultivation_activity | transfer | stock_adjustment`), `referenceId`, `referenceCode`, `cultivationCycleId`, `cultivationActivityId`, `farmId`, `plotId`, `reason`, `notes`, `performedByUserId`, `performedByName`, `performedAt`.
- **Indexes**:
  - `{ organizationId: 1, itemId: 1, performedAt: -1 }`
  - `{ organizationId: 1, warehouseId: 1, performedAt: -1 }`
  - `{ organizationId: 1, cultivationCycleId: 1, performedAt: -1 }`

### 6. `suppliers` (`SupplierModel` — `src/modules/purchasing/models/supplier.model.ts`)
- **Fields**: `organizationId`, `name`, `code`, `category` (`seeds | fertilizers | pesticides_chemicals | machinery_parts | packaging | tools_equipment | fuel_lubricants | general`), `status` (`active | inactive | blacklisted`), `contactName`, `email`, `phone`, `website`, `taxId`, `paymentTerms` (`net_15 | net_30 | net_60 | cash_on_delivery | advance`), `address`, `outstandingBalance`, `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, code: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, category: 1, status: 1 }`

### 7. `purchaseorders` (`PurchaseOrderModel` — `src/modules/purchasing/models/purchase-order.model.ts`)
- **Fields**: `organizationId`, `orderNumber`, `documentType` (`requisition | purchase_order`), `status` (`draft | requisition_pending | approved | ordered | partially_received | received | closed | cancelled`), `supplierId`, `warehouseId`, `requestedByUserId`, `requestedByName`, `approvedByUserId`, `approvedByName`, `approvedAt`, `orderDate`, `expectedDeliveryDate`, `subtotalAmount`, `taxAmount`, `totalAmount`, `invoicedAmount`, `paidAmount`, `returnedAmount`, `invoiceStatus`, `supplierInvoices[]`, `payments[]`, `returns[]`, `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, orderNumber: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, supplierId: 1, orderDate: -1 }`
  - `{ organizationId: 1, status: 1, orderDate: -1 }`

### 8. `purchaseorderitems` (`PurchaseOrderItemModel` — `src/modules/purchasing/models/purchase-order-item.model.ts`)
- **Fields**: `organizationId`, `purchaseOrderId` (ref `PurchaseOrder`), `itemId` (ref `InventoryItem`), `skuSnapshot`, `itemNameSnapshot`, `unitSnapshot`, `orderedQuantity`, `receivedQuantity`, `returnedQuantity`, `unitPrice`, `lineTotal`, `notes`.
- **Indexes**:
  - `{ organizationId: 1, purchaseOrderId: 1 }`
  - `{ organizationId: 1, itemId: 1 }`

### 9. `goodsreceipts` (`GoodsReceiptModel` — `src/modules/purchasing/models/goods-receipt.model.ts`)
- **Fields**: `organizationId`, `receiptNumber`, `purchaseOrderId`, `supplierId`, `warehouseId`, `receivedDate`, `receivedByUserId`, `receivedByName`, `deliveryNoteNumber`, `status` (`posted`), `items[]` (`purchaseOrderItemId`, `itemId`, `itemNameSnapshot`, `quantityReceived`, `batchNumber`, `expiryDate`, `unitCost`, `inventoryBatchId`, `inventoryTransactionId`), `totalReceivedValue`, `notes`.
- **Indexes**:
  - Unique partial `{ organizationId: 1, receiptNumber: 1 }` where `{ deletedAt: null }`
  - `{ organizationId: 1, purchaseOrderId: 1, receivedDate: -1 }`

### Phase 3 Extension (`cultivationactivities`)
- Added optional `inventoryConsumption` subdocument (`itemId`, `itemName`, `warehouseId`, `batchId`, `quantity`, `unit`, `totalCost`, `transactionId`) linking fertilizer/seed/pesticide activities directly to their `InventoryTransaction`.

---

## Phase 6 Collections (`src/modules/workforce/models/`, `src/modules/machinery/models/`)

> **Audit Extension (`auditlogs`)**: Extended `resourceType` enum with `"employee" | "attendance" | "leave" | "wage" | "equipment" | "maintenance" | "fuel"`.

### 1. `employees` (`EmployeeModel` — `src/modules/workforce/models/employee.model.ts`)
- **Fields**: `organizationId`, `employeeCode`, `fullName`, `email`, `phone`, `category` (`permanent | seasonal | daily_wage | contractor | supervisor | operator`), `department` (`agronomy | field_operations | irrigation | machinery_fleet | warehouse_logistics | administration | finance`), `designation`, `assignedFarmId` (ref `Farm`), `linkedMembershipId`, `employmentType`, `hireDate`, `endDate`, `wageConfig` (`payBasis`: `daily | monthly | hourly`, `baseRate`, `overtimeHourlyRate`, `currency`, `standardHoursPerDay`), `emergencyContact`, `documents[]`, `status` (`active | on_leave | suspended | terminated`), `notes`.
- **Indexes**: Unique partial `{ organizationId: 1, employeeCode: 1 }` (`deletedAt: null`), `{ organizationId: 1, department: 1, status: 1 }`, `{ organizationId: 1, assignedFarmId: 1, status: 1 }`.

### 2. `attendances` (`AttendanceModel` — `src/modules/workforce/models/attendance.model.ts`)
- **Fields**: `organizationId`, `employeeId`, `dateKey` (`YYYY-MM-DD`), `attendanceDate`, `farmId`, `plotId`, `cultivationCycleId`, `status` (`present | absent | half_day | late | on_leave`), `checkInAt`, `checkOutAt`, `regularHours`, `overtimeHours`, `totalHours`, `correctionHistory[]`, `notes`.
- **Indexes**: Unique partial `{ organizationId: 1, employeeId: 1, dateKey: 1 }` (`deletedAt: null`), `{ organizationId: 1, attendanceDate: -1, status: 1 }`.

### 3. `leaves` (`LeaveModel` — `src/modules/workforce/models/leave.model.ts`)
- **Fields**: `organizationId`, `employeeId`, `leaveType` (`annual | sick | casual | unpaid | emergency | maternity_paternity`), `startDate`, `endDate`, `totalDays`, `isPaid`, `reason`, `status` (`pending | approved | rejected | cancelled`), `reviewedByUserId`, `reviewedByName`, `reviewedAt`, `rejectionReason`, `notes`.
- **Indexes**: `{ organizationId: 1, employeeId: 1, startDate: -1 }`, `{ organizationId: 1, status: 1, startDate: -1 }`.

### 4. `wagerecords` (`WageRecordModel` — `src/modules/workforce/models/wage-record.model.ts`)
- **Fields**: `organizationId`, `wageCode`, `employeeId`, `payBasis`, `periodStart`, `periodEnd`, `farmId`, `plotId`, `cultivationCycleId`, `daysWorked`, `regularHours`, `overtimeHours`, `baseRate`, `regularPay`, `overtimePay`, `bonusAmount`, `deductionAmount`, `totalGrossPay`, `currency`, `workCompletedSummary`, `status` (`draft | approved | paid | cancelled`), `approvedByUserId`, `approvedByName`, `approvedAt`, `paidAt`, `paymentMethod`, `paymentReference`, `notes`.
- **Indexes**: Unique partial `{ organizationId: 1, wageCode: 1 }` (`deletedAt: null`), `{ organizationId: 1, farmId: 1, periodStart: -1 }`, `{ organizationId: 1, cultivationCycleId: 1, periodStart: -1 }`.

### 5. `equipment` (`EquipmentModel` — `src/modules/machinery/models/equipment.model.ts`)
- **Fields**: `organizationId`, `equipmentCode`, `name`, `category` (`tractor | harvester | planter_seeder | sprayer | tiller_plough | irrigation_pump | trailer | utility_vehicle | other`), `make`, `modelName`, `serialNumber`, `year`, `registrationNumber`, `fuelType` (`diesel | petrol | electric | hybrid | manual`), `assignedFarmId`, `status` (`available | allocated | maintenance | out_of_service | retired`), `currentMeterHours`, `nextServiceDueHours`, `nextServiceDueDate`, `purchaseDate`, `purchaseCost`, `currency`, `notes`.
- **Indexes**: Unique partial `{ organizationId: 1, equipmentCode: 1 }` (`deletedAt: null`), `{ organizationId: 1, category: 1, status: 1 }`.

### 6. `equipmentallocations` (`EquipmentAllocationModel` — `src/modules/machinery/models/equipment-allocation.model.ts`)
- **Fields**: `organizationId`, `allocationCode`, `equipmentId`, `farmId`, `plotId`, `cultivationCycleId`, `operatorEmployeeId`, `operatorName`, `taskDescription`, `allocatedFrom`, `allocatedTo`, `returnedAt`, `startMeterHours`, `endMeterHours`, `operatingHoursLogged`, `status` (`scheduled | active | completed | cancelled`), `notes`.
- **Indexes**: Unique partial `{ organizationId: 1, allocationCode: 1 }` (`deletedAt: null`), `{ organizationId: 1, equipmentId: 1, status: 1 }`.

### 7. `maintenancerecords` (`MaintenanceRecordModel` — `src/modules/machinery/models/maintenance-record.model.ts`)
- **Fields**: `organizationId`, `recordNumber`, `equipmentId`, `maintenanceType` (`preventive | scheduled_service | repair | breakdown | inspection`), `status` (`scheduled | in_progress | completed | cancelled`), `scheduledDate`, `completedDate`, `meterHoursAtService`, `nextServiceDueHours`, `nextServiceDueDate`, `performedBy`, `vendorName`, `laborCost`, `partsCost`, `totalCost`, `currency`, `partsUsed[]` (`inventoryItemId`, `warehouseId`, `batchId`, `partName`, `quantity`, `unitCost`, `totalCost`, `transactionId`), `issueDescription`, `workPerformed`, `notes`.
- **Indexes**: Unique partial `{ organizationId: 1, recordNumber: 1 }` (`deletedAt: null`), `{ organizationId: 1, equipmentId: 1, scheduledDate: -1 }`.

### 8. `fuelrecords` (`FuelRecordModel` — `src/modules/machinery/models/fuel-record.model.ts`)
- **Fields**: `organizationId`, `fuelCode`, `equipmentId`, `farmId`, `cultivationCycleId`, `operatorEmployeeId`, `fueledAt`, `quantityLiters`, `unitCost`, `totalCost`, `currency`, `meterHoursAtFill`, `previousMeterHours`, `hoursSinceLastFill`, `fuelEfficiencyLitersPerHour`, `inventoryItemId`, `warehouseId`, `transactionId`, `supplierOrStation`, `notes`.
- **Indexes**: Unique partial `{ organizationId: 1, fuelCode: 1 }` (`deletedAt: null`), `{ organizationId: 1, equipmentId: 1, fueledAt: -1 }`.

---

## Phase 7 Collections (`src/modules/harvest/models/`, `src/modules/warehouses/models/`)

> **Ledger Extension (`inventorytransactions`)**: Added `"harvest_intake"` and `"wastage"` to `transactionType`, and `"harvest_batch"`, `"wastage_record"`, `"quality_inspection"` to `referenceType`.
> **Audit Extension (`auditlogs`)**: Added `"harvest" | "storage" | "quality" | "wastage"` to `resourceType`.
> **Reused Existing Model**: `WarehouseModel` (`warehouses`) from Phase 5.

### 1. `storagelocations` (`StorageLocationModel` — `src/modules/warehouses/models/storage-location.model.ts`)
- **Fields**: `organizationId`, `warehouseId`, `name`, `code`, `locationType` (`zone | rack | bin | cold_room | silo_cell | pallet_bay | loading_dock`), `status` (`active | full | maintenance | inactive`), `capacityKg`, `currentOccupancyKg`, `targetTempC`, `targetHumidityPercent`, `aisle`, `row`, `notes`.

### 2. `productgrades` (`ProductGradeModel` — `src/modules/harvest/models/product-grade.model.ts`)
- **Fields**: `organizationId`, `name`, `code`, `cropId`, `rankOrder`, `maxMoisturePercent`, `maxDefectPercent`, `priceMultiplier`, `description`, `isActive`.

### 3. `harvestplans` (`HarvestPlanModel` — `src/modules/harvest/models/harvest-plan.model.ts`)
- **Fields**: `organizationId`, `planCode`, `title`, `farmId`, `plotId`, `cultivationCycleId`, `cropId`, `scheduledStartDate`, `scheduledEndDate`, `expectedYieldKg`, `estimatedLabourCost`, `estimatedCrewSize`, `targetWarehouseId`, `status` (`draft | scheduled | in_progress | completed | cancelled`), `supervisorName`, `notes`.

### 4. `harvestrecords` (`HarvestRecordModel` — `src/modules/harvest/models/harvest-record.model.ts`)
- **Fields**: `organizationId`, `recordCode`, `harvestPlanId`, `farmId`, `plotId`, `cultivationCycleId`, `cropId`, `harvestDate`, `expectedYieldKg`, `actualYieldKg`, `lossQuantityKg`, `netYieldKg`, `qualityRating`, `gradeId`, `moisturePercent`, `labourCost`, `currency`, `harvestedByName`, `batchId`, `notes`.

### 5. `harvestbatches` (`HarvestBatchModel` — `src/modules/harvest/models/harvest-batch.model.ts`)
- **Fields**: `organizationId`, `batchCode`, `harvestRecordId`, `farmId`, `plotId`, `cultivationCycleId`, `cropId`, `harvestDate`, `gradeId`, `initialQuantityKg`, `currentQuantityKg`, `wastageQuantityKg`, `packagingType`, `packagedUnits`, `unitWeightKg`, `inventoryItemId`, `warehouseId`, `storageLocationId`, `inventoryBatchId`, `inventoryTransactionId`, `unitCostEstimate`, `receivedAt`, `expiryDate`, `dispatchReference`, `dispatchedAt`, `status`, `notes`.

### 6. `qualityinspections` (`QualityInspectionModel` — `src/modules/harvest/models/quality-inspection.model.ts`)
- **Fields**: `organizationId`, `inspectionCode`, `harvestBatchId`, `warehouseId`, `gradeId`, `inspectedAt`, `inspectorName`, `moisturePercent`, `foreignMatterPercent`, `defectPercent`, `temperatureC`, `outcome` (`passed | conditional | quarantine | rejected`), `observations`, `correctiveAction`.

### 7. `wastagerecords` (`WastageRecordModel` — `src/modules/harvest/models/wastage-record.model.ts`)
- **Fields**: `organizationId`, `wastageCode`, `harvestBatchId`, `warehouseId`, `storageLocationId`, `recordedAt`, `cause`, `quantityKg`, `estimatedLossValue`, `currency`, `inventoryTransactionId`, `recordedByName`, `disposalMethod`, `notes`.

---

## Phase 8 Collections (`src/modules/sales/models/`)

> **Ledger Extension (`inventorytransactions`)**: Added `"sales_dispatch"` and `"sales_return"` to `transactionType`, and `"sales_order"`, `"delivery"`, `"sales_return"` to `referenceType`.
> **Audit Extension (`auditlogs`)**: Added `"customer" | "sales" | "invoice" | "payment" | "delivery"` to `resourceType`.

1. **`customers` (`CustomerModel`)**: Code, category, contact, billing/delivery addresses, credit limit, payment terms, `outstandingBalance`.
2. **`products` (`ProductModel`)**: SKU, linked `cropId` / `inventoryItemId`, unit, `basePrice`, `taxRatePercent`, `requiresBatchTraceability`.
3. **`pricelists` (`PriceListModel`)**: Default and customer-specific unit prices, min quantities, and discount percentages.
4. **`quotations` (`QuotationModel`)**: Customer quotes with line items, taxes/discounts, validity date, and SO conversion ref.
5. **`salesorders` (`SalesOrderModel`)**: Order lifecycle (`draft | pending_approval | approved | dispatched | delivered | cancelled`), `inventoryDeducted` flag (false until dispatch), credit sale flag.
6. **`salesorderitems` (`SalesOrderItemModel`)**: Line quantities (`orderedQuantity`, `dispatchedQuantity`, `returnedQuantity`), optional `harvestBatchId` & `batchCodeSnapshot`, linked `inventoryTransactionId`.
7. **`invoices` (`InvoiceModel`)**: Invoice numbering, subtotal/discount/tax/total, `paidAmount`, `creditedAmount`, `balanceDue`, status (`unpaid | partially_paid | paid | void`).
8. **`payments` (`PaymentModel`)**: Receipt numbering, full/partial payments linked to `Invoice`, `SalesOrder`, and `Customer`.
9. **`deliveries` (`DeliveryModel`)**: Scheduling, driver/vehicle/carrier assignment, dispatch & delivery timestamps, status.
10. **`salesreturns` (`SalesReturnModel`)**: Return number, returned qty, credit amount, `restockToWarehouse`, linked `inventoryTransactionId`.

---

## Phase 9 Collections (`src/modules/finance/models/`)

> **Audit Extension (`auditlogs`)**: Added `"finance"` to `resourceType`.

1. **`financeaccounts` (`FinanceAccountModel`)**: Cash and Bank accounts with `openingBalance` and transactionally maintained `currentBalance`.
2. **`expensecategories` (`ExpenseCategoryModel`)**: Configurable categories mapped to cost groups (`seeds`, `fertilizers`, `pesticides`, `labour`, `machinery`, `fuel`, `irrigation`, `utilities`, `transport`, `land_lease`, `other`).
3. **`financialtransactions` (`FinancialTransactionModel`)**: Auditable inflow/outflow ledger with optional `farmId`, `plotId`, `cultivationCycleId`, `supplierId`, `customerId`, `purchaseOrderId`, `invoiceId`, and unique partial `{ organizationId, sourceType, sourceId }` deduplication index.


---

## Phase 10 Collections (`src/modules/notifications/models/` & `src/modules/integrations/models/`)

> **Audit Extension (`auditlogs`)**: Extended `resourceType` enum with `"notification" | "integration" | "job"`.

### 1. `notifications` (`NotificationModel`)
- **Fields**: `organizationId`, `recipientUserId`, `category`, `priority` (`low | medium | high | critical`), `title`, `message`, `actionUrl`, `isRead`, `readAt`, `dedupeKey`, `channels[]` (`in_app | email | whatsapp | sms`), `deliveryRecords[]` (`channel`, `provider`, `status`, `externalMessageId`, `error`, `attemptedAt`), `metadata`.
- **Indexes**: Unique partial `{ organizationId: 1, recipientUserId: 1, dedupeKey: 1 }` where `dedupeKey` is a string and `deletedAt: null`; `{ organizationId: 1, recipientUserId: 1, isRead: 1, createdAt: -1 }`.

### 2. `notificationpreferences` (`NotificationPreferenceModel`)
- **Fields**: `organizationId`, `userId`, `inAppEnabled`, `emailEnabled`, `whatsappEnabled`, `smsEnabled`, `categoryOverrides`, `quietHoursStart`, `quietHoursEnd`.
- **Indexes**: Unique partial `{ organizationId: 1, userId: 1 }` where `{ deletedAt: null }`.

### 3. `integrationconfigs` (`IntegrationConfigModel`)
- **Fields**: `organizationId`, `integrationType` (`email | whatsapp | sms | weather | storage`), `providerKey`, `displayName`, `isEnabled`, `config` (non-secret settings only; secret-like keys stripped server-side), `lastTestedAt`, `lastTestStatus`, `lastTestMessage`.
- **Indexes**: Unique partial `{ organizationId: 1, integrationType: 1 }` where `{ deletedAt: null }`.

### 4. `backgroundjobs` (`BackgroundJobModel`)
- **Fields**: `organizationId`, `jobType` (`low_stock_alerts | expiry_alerts | task_deadline_reminders | harvest_reminders | irrigation_reminders | payment_reminders | periodic_report | notification_dispatch`), `status` (`queued | running | completed | failed`), `scheduledFor`, `startedAt`, `completedAt`, `lockedBy`, `lockedAt`, `attempts`, `maxAttempts`, `payload`, `dedupeKey`, `resultSummary`, `lastError`.
- **Indexes**: `{ status: 1, scheduledFor: 1 }`, `{ organizationId: 1, jobType: 1, createdAt: -1 }`.
