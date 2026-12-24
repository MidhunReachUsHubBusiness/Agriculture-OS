import { Types, type HydratedDocument } from "mongoose";
import {
  assertPermission,
  assertRecordBelongsToTenant,
  withTenantFilter,
  type TenantContext,
} from "@/lib/auth";
import { connectToDatabase, withTransaction } from "@/lib/db";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import { UserModel } from "@/modules/auth/models/user.model";
import { recordAuditLog } from "@/modules/auth/services/audit.service";
import { HarvestBatchModel } from "@/modules/harvest/models/harvest-batch.model";
import { applyInventoryMovementTx } from "@/modules/inventory/services/stock-ledger.service";
import { WarehouseModel } from "@/modules/warehouses/models/warehouse.model";
import { CustomerModel, type CustomerDocument } from "../models/customer.model";
import { DeliveryModel, type DeliveryDocument } from "../models/delivery.model";
import { InvoiceModel, type InvoiceDocument } from "../models/invoice.model";
import { PaymentModel, type PaymentDocument } from "../models/payment.model";
import { PriceListModel, type PriceListDocument } from "../models/price-list.model";
import { ProductModel, type ProductDocument } from "../models/product.model";
import { QuotationModel, type QuotationDocument } from "../models/quotation.model";
import {
  SalesOrderItemModel,
  type SalesOrderItemDocument,
} from "../models/sales-order-item.model";
import {
  SalesOrderModel,
  type SalesOrderDocument,
} from "../models/sales-order.model";
import {
  SalesReturnModel,
  type SalesReturnDocument,
} from "../models/sales-return.model";
import type {
  CreateDeliveryPayloadInput,
  CreateInvoicePayloadInput,
  CustomerPayloadInput,
  PriceListPayloadInput,
  ProductPayloadInput,
  QuotationPayloadInput,
  RecordPaymentPayloadInput,
  SalesOrderPayloadInput,
  SalesReturnPayloadInput,
  UpdateDeliveryStatusInput,
} from "../schemas/sales.schema";

export interface CustomerDTO {
  id: string;
  customerCode: string;
  name: string;
  category: CustomerDocument["category"];
  status: CustomerDocument["status"];
  contactName: string | null;
  email: string | null;
  phone: string | null;
  billingAddress: CustomerDocument["billingAddress"];
  deliveryAddress: CustomerDocument["deliveryAddress"];
  creditLimit: number;
  paymentTermsDays: number;
  outstandingBalance: number;
  orderCount: number;
  totalRevenue: number;
  currency: string;
}

export interface ProductDTO {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  cropId: string | null;
  inventoryItemId: string | null;
  unit: string;
  basePrice: number;
  taxRatePercent: number;
  currency: string;
  requiresBatchTraceability: boolean;
  isActive: boolean;
}

export interface PriceListDTO {
  id: string;
  code: string;
  name: string;
  customerId: string | null;
  customerName: string | null;
  items: {
    productId: string;
    productName: string;
    unitPrice: number;
    minQuantity: number;
    discountPercent: number;
  }[];
  isActive: boolean;
}

export interface SalesOrderItemDTO {
  id: string;
  productId: string;
  productNameSnapshot: string;
  skuSnapshot: string;
  unitSnapshot: string;
  harvestBatchId: string | null;
  batchCodeSnapshot: string | null;
  orderedQuantity: number;
  dispatchedQuantity: number;
  returnedQuantity: number;
  unitPrice: number;
  discountAmount: number;
  taxAmount: number;
  lineTotal: number;
}

export interface SalesOrderDTO {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  warehouseId: string;
  warehouseName: string;
  orderDate: string;
  expectedDeliveryDate: string | null;
  subtotalAmount: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  isCreditSale: boolean;
  status: SalesOrderDocument["status"];
  inventoryDeducted: boolean;
  approvedByName: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  items: SalesOrderItemDTO[];
  notes: string | null;
}

export interface QuotationDTO {
  id: string;
  quoteNumber: string;
  customerId: string;
  customerName: string;
  quoteDate: string;
  validUntil: string;
  totalAmount: number;
  status: QuotationDocument["status"];
  items: QuotationDocument["items"];
  convertedSalesOrderId: string | null;
}

export interface InvoiceDTO {
  id: string;
  invoiceNumber: string;
  salesOrderId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  issueDate: string;
  dueDate: string;
  subtotalAmount: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  creditedAmount: number;
  balanceDue: number;
  isCreditSale: boolean;
  status: InvoiceDocument["status"];
}

export interface PaymentDTO {
  id: string;
  receiptNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  paymentDate: string;
  amount: number;
  method: PaymentDocument["method"];
  reference: string | null;
  recordedByName: string;
}

export interface DeliveryDTO {
  id: string;
  deliveryNumber: string;
  salesOrderId: string;
  orderNumber: string;
  customerName: string;
  warehouseName: string;
  scheduledDate: string;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  driverName: string | null;
  vehicleNumber: string | null;
  carrierName: string | null;
  receivedByName: string | null;
  status: DeliveryDocument["status"];
}

export interface SalesReturnDTO {
  id: string;
  returnNumber: string;
  salesOrderId: string;
  orderNumber: string;
  customerName: string;
  productName: string;
  quantityReturned: number;
  creditAmount: number;
  restockToWarehouse: boolean;
  reason: string;
  returnedAt: string;
}

export interface SalesDashboardStats {
  totalCustomers: number;
  totalOrders: number;
  pendingApprovalOrders: number;
  totalSalesRevenue: number;
  totalInvoiced: number;
  totalCollected: number;
  totalOutstandingReceivables: number;
  activeDeliveries: number;
  totalReturnsAmount: number;
  revenueByCustomer: { customerName: string; revenue: number }[];
  ordersByStatus: { status: string; count: number }[];
}

async function resolveActorName(userId: string): Promise<string> {
  const user = await UserModel.findById(userId).select("name").lean();
  return user?.name ?? "Operator";
}

export async function requireTenantCustomer(
  organizationId: string,
  customerId: string
): Promise<HydratedDocument<CustomerDocument>> {
  const doc = await CustomerModel.findOne({
    _id: new Types.ObjectId(customerId),
    deletedAt: null,
  });
  if (!doc) throw new NotFoundError("Customer not found");
  assertRecordBelongsToTenant(doc.organizationId, organizationId);
  return doc;
}

export async function requireTenantSalesOrder(
  organizationId: string,
  orderId: string
): Promise<HydratedDocument<SalesOrderDocument>> {
  const doc = await SalesOrderModel.findOne({
    _id: new Types.ObjectId(orderId),
    deletedAt: null,
  });
  if (!doc) throw new NotFoundError("Sales order not found");
  assertRecordBelongsToTenant(doc.organizationId, organizationId);
  return doc;
}

async function resolveCustomerUnitPrice(
  organizationId: string,
  customerId: string,
  product: ProductDocument,
  quantity: number
): Promise<{ unitPrice: number; defaultDiscountPercent: number }> {
  const priceLists = await PriceListModel.find(
    withTenantFilter(organizationId, {
      isActive: true,
      $or: [{ customerId: new Types.ObjectId(customerId) }, { customerId: null }],
    })
  )
    .sort({ customerId: -1 })
    .lean();

  for (const list of priceLists) {
    const match = (list.items ?? []).find(
      (i) =>
        String(i.productId) === String(product._id) && quantity >= i.minQuantity
    );
    if (match) {
      return {
        unitPrice: match.unitPrice,
        defaultDiscountPercent: match.discountPercent,
      };
    }
  }
  return { unitPrice: product.basePrice, defaultDiscountPercent: 0 };
}

// ============================================================================
// Customers, Products & Price Lists
// ============================================================================

export async function listCustomers(
  context: TenantContext
): Promise<CustomerDTO[]> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const [customers, orders] = await Promise.all([
    CustomerModel.find(withTenantFilter(context.organizationId))
      .sort({ name: 1 })
      .lean(),
    SalesOrderModel.find(
      withTenantFilter(context.organizationId, {
        status: { $ne: "cancelled" as const },
      })
    )
      .select("customerId totalAmount")
      .lean(),
  ]);

  const statsMap = new Map<string, { count: number; total: number }>();
  for (const o of orders) {
    const key = String(o.customerId);
    const prev = statsMap.get(key) ?? { count: 0, total: 0 };
    prev.count += 1;
    prev.total += o.totalAmount;
    statsMap.set(key, prev);
  }

  return (customers as CustomerDocument[]).map((c) => {
    const st = statsMap.get(String(c._id)) ?? { count: 0, total: 0 };
    return {
      id: String(c._id),
      customerCode: c.customerCode,
      name: c.name,
      category: c.category,
      status: c.status,
      contactName: c.contactName ?? null,
      email: c.email ?? null,
      phone: c.phone ?? null,
      billingAddress: c.billingAddress ?? {},
      deliveryAddress: c.deliveryAddress ?? {},
      creditLimit: c.creditLimit,
      paymentTermsDays: c.paymentTermsDays,
      outstandingBalance: c.outstandingBalance,
      orderCount: st.count,
      totalRevenue: Number(st.total.toFixed(2)),
      currency: c.currency,
    };
  });
}

export async function createCustomer(
  context: TenantContext,
  input: CustomerPayloadInput
): Promise<CustomerDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const dup = await CustomerModel.findOne(
    withTenantFilter(context.organizationId, {
      customerCode: input.customerCode,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(`Customer code "${input.customerCode}" already exists`);
  }

  const created = await CustomerModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    customerCode: input.customerCode,
    name: input.name.trim(),
    category: input.category,
    status: input.status,
    contactName: input.contactName || null,
    email: input.email || null,
    phone: input.phone || null,
    taxId: input.taxId || null,
    billingAddress: input.billingAddress ?? {},
    deliveryAddress: input.deliveryAddress ?? {},
    creditLimit: input.creditLimit,
    paymentTermsDays: input.paymentTermsDays,
    outstandingBalance: 0,
    currency: input.currency,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  await recordAuditLog({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "customer.create",
    resourceType: "customer",
    resourceId: String(created._id),
    metadata: { customerCode: created.customerCode, name: created.name },
  });

  const list = await listCustomers(context);
  return list.find((c) => c.id === String(created._id))!;
}

export async function listProducts(
  context: TenantContext
): Promise<ProductDTO[]> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const docs = await ProductModel.find(withTenantFilter(context.organizationId))
    .sort({ name: 1 })
    .lean();

  return (docs as ProductDocument[]).map((p) => ({
    id: String(p._id),
    sku: p.sku,
    name: p.name,
    description: p.description ?? null,
    cropId: p.cropId ? String(p.cropId) : null,
    inventoryItemId: p.inventoryItemId ? String(p.inventoryItemId) : null,
    unit: p.unit,
    basePrice: p.basePrice,
    taxRatePercent: p.taxRatePercent,
    currency: p.currency,
    requiresBatchTraceability: p.requiresBatchTraceability,
    isActive: p.isActive,
  }));
}

export async function createProduct(
  context: TenantContext,
  input: ProductPayloadInput
): Promise<ProductDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const dup = await ProductModel.findOne(
    withTenantFilter(context.organizationId, { sku: input.sku })
  ).lean();
  if (dup) {
    throw new ConflictError(`Product SKU "${input.sku}" already exists`);
  }

  const created = await ProductModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    sku: input.sku,
    name: input.name.trim(),
    description: input.description || null,
    cropId: input.cropId ? new Types.ObjectId(input.cropId) : null,
    inventoryItemId: input.inventoryItemId
      ? new Types.ObjectId(input.inventoryItemId)
      : null,
    unit: input.unit,
    basePrice: input.basePrice,
    taxRatePercent: input.taxRatePercent,
    currency: input.currency,
    requiresBatchTraceability: input.requiresBatchTraceability,
    isActive: input.isActive,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  const list = await listProducts(context);
  return list.find((p) => p.id === String(created._id))!;
}

export async function listPriceLists(
  context: TenantContext
): Promise<PriceListDTO[]> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const [lists, customers, products] = await Promise.all([
    PriceListModel.find(withTenantFilter(context.organizationId)).lean(),
    CustomerModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
    ProductModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);
  const custMap = new Map(customers.map((c) => [String(c._id), c.name]));
  const prodMap = new Map(products.map((p) => [String(p._id), p.name]));

  return (lists as PriceListDocument[]).map((l) => ({
    id: String(l._id),
    code: l.code,
    name: l.name,
    customerId: l.customerId ? String(l.customerId) : null,
    customerName: l.customerId ? custMap.get(String(l.customerId)) ?? null : null,
    items: (l.items ?? []).map((i) => ({
      productId: String(i.productId),
      productName: prodMap.get(String(i.productId)) ?? "Product",
      unitPrice: i.unitPrice,
      minQuantity: i.minQuantity,
      discountPercent: i.discountPercent,
    })),
    isActive: l.isActive,
  }));
}

export async function createPriceList(
  context: TenantContext,
  input: PriceListPayloadInput
): Promise<PriceListDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const created = await PriceListModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    code: input.code,
    name: input.name.trim(),
    customerId: input.customerId ? new Types.ObjectId(input.customerId) : null,
    currency: input.currency,
    items: input.items.map((i) => ({
      productId: new Types.ObjectId(i.productId),
      unitPrice: i.unitPrice,
      minQuantity: i.minQuantity,
      discountPercent: i.discountPercent,
    })),
    isActive: input.isActive,
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  const list = await listPriceLists(context);
  return list.find((l) => l.id === String(created._id))!;
}

// ============================================================================
// Quotations & Sales Orders (NO Inventory Deduction Until Dispatch!)
// ============================================================================

export async function listQuotations(
  context: TenantContext
): Promise<QuotationDTO[]> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const [quotes, customers] = await Promise.all([
    QuotationModel.find(withTenantFilter(context.organizationId))
      .sort({ quoteDate: -1 })
      .lean(),
    CustomerModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);
  const custMap = new Map(customers.map((c) => [String(c._id), c.name]));

  return (quotes as QuotationDocument[]).map((q) => ({
    id: String(q._id),
    quoteNumber: q.quoteNumber,
    customerId: String(q.customerId),
    customerName: custMap.get(String(q.customerId)) ?? "Customer",
    quoteDate: q.quoteDate.toISOString(),
    validUntil: q.validUntil.toISOString(),
    totalAmount: q.totalAmount,
    status: q.status,
    items: q.items,
    convertedSalesOrderId: q.convertedSalesOrderId
      ? String(q.convertedSalesOrderId)
      : null,
  }));
}

export async function createQuotation(
  context: TenantContext,
  input: QuotationPayloadInput
): Promise<QuotationDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const customer = await requireTenantCustomer(
    context.organizationId,
    input.customerId
  );
  let subtotal = 0;
  let totalDiscount = 0;
  let totalTax = 0;
  const lineDocs: QuotationDocument["items"] = [];

  for (const line of input.items) {
    const product = await ProductModel.findOne({
      _id: new Types.ObjectId(line.productId),
      deletedAt: null,
    }).lean();
    if (!product) throw new NotFoundError("Product not found");
    assertRecordBelongsToTenant(product.organizationId, context.organizationId);

    const resolved = await resolveCustomerUnitPrice(
      context.organizationId,
      String(customer._id),
      product as ProductDocument,
      line.quantity
    );
    const unitPrice = line.unitPrice ?? resolved.unitPrice;
    const discPct = line.discountPercent || resolved.defaultDiscountPercent;
    const rawSub = line.quantity * unitPrice;
    const discAmt = Number(((rawSub * discPct) / 100).toFixed(2));
    const taxable = rawSub - discAmt;
    const taxPct = line.taxRatePercent ?? product.taxRatePercent;
    const taxAmt = Number(((taxable * taxPct) / 100).toFixed(2));
    subtotal += rawSub;
    totalDiscount += discAmt;
    totalTax += taxAmt;

    lineDocs.push({
      productId: product._id,
      productNameSnapshot: product.name,
      unitSnapshot: product.unit,
      quantity: line.quantity,
      unitPrice,
      discountAmount: discAmt,
      taxAmount: taxAmt,
      lineTotal: Number((taxable + taxAmt).toFixed(2)),
    });
  }

  const created = await QuotationModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    quoteNumber: input.quoteNumber,
    customerId: customer._id,
    quoteDate: input.quoteDate,
    validUntil: input.validUntil,
    items: lineDocs,
    subtotalAmount: Number(subtotal.toFixed(2)),
    discountAmount: Number(totalDiscount.toFixed(2)),
    taxAmount: Number(totalTax.toFixed(2)),
    totalAmount: Number((subtotal - totalDiscount + totalTax).toFixed(2)),
    currency: customer.currency || "USD",
    status: "sent",
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  const list = await listQuotations(context);
  return list.find((q) => q.id === String(created._id))!;
}

async function hydrateSalesOrders(
  organizationId: string,
  orders: SalesOrderDocument[]
): Promise<SalesOrderDTO[]> {
  if (orders.length === 0) return [];
  const orgObjId = new Types.ObjectId(organizationId);
  const orderIds = orders.map((o) => o._id);

  const [customers, warehouses, items] = await Promise.all([
    CustomerModel.find({ organizationId: orgObjId }).select("name").lean(),
    WarehouseModel.find({ organizationId: orgObjId }).select("name").lean(),
    SalesOrderItemModel.find({
      organizationId: orgObjId,
      salesOrderId: { $in: orderIds },
      deletedAt: null,
    }).lean(),
  ]);
  const custMap = new Map(customers.map((c) => [String(c._id), c.name]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));
  const itemMap = new Map<string, SalesOrderItemDTO[]>();
  for (const item of items as SalesOrderItemDocument[]) {
    const key = String(item.salesOrderId);
    const list = itemMap.get(key) ?? [];
    list.push({
      id: String(item._id),
      productId: String(item.productId),
      productNameSnapshot: item.productNameSnapshot,
      skuSnapshot: item.skuSnapshot,
      unitSnapshot: item.unitSnapshot,
      harvestBatchId: item.harvestBatchId ? String(item.harvestBatchId) : null,
      batchCodeSnapshot: item.batchCodeSnapshot ?? null,
      orderedQuantity: item.orderedQuantity,
      dispatchedQuantity: item.dispatchedQuantity,
      returnedQuantity: item.returnedQuantity,
      unitPrice: item.unitPrice,
      discountAmount: item.discountAmount,
      taxAmount: item.taxAmount,
      lineTotal: item.lineTotal,
    });
    itemMap.set(key, list);
  }

  return orders.map((o) => ({
    id: String(o._id),
    orderNumber: o.orderNumber,
    customerId: String(o.customerId),
    customerName: custMap.get(String(o.customerId)) ?? "Customer",
    warehouseId: String(o.warehouseId),
    warehouseName: whMap.get(String(o.warehouseId)) ?? "Warehouse",
    orderDate: o.orderDate.toISOString(),
    expectedDeliveryDate: o.expectedDeliveryDate
      ? o.expectedDeliveryDate.toISOString()
      : null,
    subtotalAmount: o.subtotalAmount,
    discountAmount: o.discountAmount,
    taxAmount: o.taxAmount,
    totalAmount: o.totalAmount,
    currency: o.currency,
    isCreditSale: o.isCreditSale,
    status: o.status,
    inventoryDeducted: o.inventoryDeducted,
    approvedByName: o.approvedByName ?? null,
    dispatchedAt: o.dispatchedAt ? o.dispatchedAt.toISOString() : null,
    deliveredAt: o.deliveredAt ? o.deliveredAt.toISOString() : null,
    items: itemMap.get(String(o._id)) ?? [],
    notes: o.notes ?? null,
  }));
}

export async function listSalesOrders(
  context: TenantContext,
  status?: string
): Promise<SalesOrderDTO[]> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const filter: Record<string, unknown> = withTenantFilter(
    context.organizationId
  );
  if (status) {
    filter.status = status;
  }
  const docs = await SalesOrderModel.find(filter)
    .sort({ orderDate: -1 })
    .lean();
  return hydrateSalesOrders(
    context.organizationId,
    docs as SalesOrderDocument[]
  );
}

export async function createSalesOrder(
  context: TenantContext,
  input: SalesOrderPayloadInput
): Promise<SalesOrderDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const dup = await SalesOrderModel.findOne(
    withTenantFilter(context.organizationId, { orderNumber: input.orderNumber })
  ).lean();
  if (dup) {
    throw new ConflictError(`Sales order "${input.orderNumber}" already exists`);
  }

  const customer = await requireTenantCustomer(
    context.organizationId,
    input.customerId
  );
  if (customer.status === "credit_hold" && input.isCreditSale) {
    throw new ConflictError(
      `Customer "${customer.name}" is on credit hold and cannot place credit orders`
    );
  }

  const warehouse = await WarehouseModel.findOne({
    _id: new Types.ObjectId(input.warehouseId),
    deletedAt: null,
  }).lean();
  if (!warehouse) throw new NotFoundError("Warehouse not found");
  assertRecordBelongsToTenant(warehouse.organizationId, context.organizationId);

  const actorName = await resolveActorName(context.userId);
  const orderId = new Types.ObjectId();

  let subtotal = 0;
  let totalDiscount = 0;
  let totalTax = 0;

  const linePayloads: Record<string, unknown>[] = [];
  for (const line of input.items) {
    const product = await ProductModel.findOne({
      _id: new Types.ObjectId(line.productId),
      deletedAt: null,
    }).lean();
    if (!product) throw new NotFoundError("Product not found");
    assertRecordBelongsToTenant(product.organizationId, context.organizationId);

    let batchCode: string | null = null;
    if (line.harvestBatchId) {
      const hb = await HarvestBatchModel.findOne({
        _id: new Types.ObjectId(line.harvestBatchId),
        deletedAt: null,
      }).lean();
      if (!hb) throw new NotFoundError("Harvest batch not found");
      assertRecordBelongsToTenant(hb.organizationId, context.organizationId);
      if (hb.status === "quarantined") {
        throw new ConflictError(
          `Cannot allocate quarantined harvest batch "${hb.batchCode}"`
        );
      }
      batchCode = hb.batchCode;
    }

    const resolved = await resolveCustomerUnitPrice(
      context.organizationId,
      String(customer._id),
      product as ProductDocument,
      line.quantity
    );
    const unitPrice = line.unitPrice ?? resolved.unitPrice;
    const discPct = line.discountPercent || resolved.defaultDiscountPercent;
    const rawSub = line.quantity * unitPrice;
    const discAmt = Number(((rawSub * discPct) / 100).toFixed(2));
    const taxable = rawSub - discAmt;
    const taxPct = line.taxRatePercent ?? product.taxRatePercent;
    const taxAmt = Number(((taxable * taxPct) / 100).toFixed(2));
    subtotal += rawSub;
    totalDiscount += discAmt;
    totalTax += taxAmt;

    linePayloads.push({
      organizationId: new Types.ObjectId(context.organizationId),
      salesOrderId: orderId,
      productId: product._id,
      inventoryItemId: product.inventoryItemId ?? null,
      harvestBatchId: line.harvestBatchId
        ? new Types.ObjectId(line.harvestBatchId)
        : null,
      batchCodeSnapshot: batchCode,
      skuSnapshot: product.sku,
      productNameSnapshot: product.name,
      unitSnapshot: product.unit,
      orderedQuantity: line.quantity,
      dispatchedQuantity: 0,
      returnedQuantity: 0,
      unitPrice,
      discountAmount: discAmt,
      taxAmount: taxAmt,
      lineTotal: Number((taxable + taxAmt).toFixed(2)),
      createdBy: new Types.ObjectId(context.userId),
      updatedBy: new Types.ObjectId(context.userId),
    });
  }

  const created = await withTransaction(async (session) => {
    // CRITICAL RULE: Creating or approving a SalesOrder does NOT deduct inventory.
    const [order] = await SalesOrderModel.create(
      [
        {
          _id: orderId,
          organizationId: new Types.ObjectId(context.organizationId),
          orderNumber: input.orderNumber,
          customerId: customer._id,
          quotationId: input.quotationId
            ? new Types.ObjectId(input.quotationId)
            : null,
          warehouseId: warehouse._id,
          orderDate: input.orderDate,
          expectedDeliveryDate: input.expectedDeliveryDate ?? null,
          subtotalAmount: Number(subtotal.toFixed(2)),
          discountAmount: Number(totalDiscount.toFixed(2)),
          taxAmount: Number(totalTax.toFixed(2)),
          totalAmount: Number((subtotal - totalDiscount + totalTax).toFixed(2)),
          currency: customer.currency || "USD",
          isCreditSale: input.isCreditSale,
          status: input.initialStatus,
          inventoryDeducted: false,
          approvedByUserId:
            input.initialStatus === "approved"
              ? new Types.ObjectId(context.userId)
              : null,
          approvedByName: input.initialStatus === "approved" ? actorName : null,
          approvedAt: input.initialStatus === "approved" ? new Date() : null,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    await SalesOrderItemModel.create(
      linePayloads,
      session ? { session } : undefined
    );

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "sales_order.create",
      resourceType: "sales",
      resourceId: String(order._id),
      metadata: { orderNumber: order.orderNumber, totalAmount: order.totalAmount },
      session: session ?? undefined,
    });

    return order;
  });

  const [dto] = await hydrateSalesOrders(context.organizationId, [created]);
  return dto;
}

export async function approveSalesOrder(
  context: TenantContext,
  orderId: string
): Promise<SalesOrderDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const order = await requireTenantSalesOrder(context.organizationId, orderId);
  if (order.status !== "draft" && order.status !== "pending_approval") {
    throw new ConflictError(`Order "${order.orderNumber}" cannot be approved in status "${order.status}"`);
  }
  const actorName = await resolveActorName(context.userId);
  order.status = "approved";
  order.approvedByUserId = new Types.ObjectId(context.userId);
  order.approvedByName = actorName;
  order.approvedAt = new Date();
  order.updatedBy = new Types.ObjectId(context.userId);
  await order.save();

  const [dto] = await hydrateSalesOrders(context.organizationId, [order]);
  return dto;
}

// ============================================================================
// Distribution, Dispatch (Atomic Inventory Deduction!) & Delivery
// ============================================================================

export async function listDeliveries(
  context: TenantContext
): Promise<DeliveryDTO[]> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const [deliveries, orders, customers, warehouses] = await Promise.all([
    DeliveryModel.find(withTenantFilter(context.organizationId))
      .sort({ scheduledDate: -1 })
      .lean(),
    SalesOrderModel.find(withTenantFilter(context.organizationId))
      .select("orderNumber")
      .lean(),
    CustomerModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
    WarehouseModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);
  const orderMap = new Map(orders.map((o) => [String(o._id), o.orderNumber]));
  const custMap = new Map(customers.map((c) => [String(c._id), c.name]));
  const whMap = new Map(warehouses.map((w) => [String(w._id), w.name]));

  return (deliveries as DeliveryDocument[]).map((d) => ({
    id: String(d._id),
    deliveryNumber: d.deliveryNumber,
    salesOrderId: String(d.salesOrderId),
    orderNumber: orderMap.get(String(d.salesOrderId)) ?? "SO",
    customerName: custMap.get(String(d.customerId)) ?? "Customer",
    warehouseName: whMap.get(String(d.warehouseId)) ?? "Warehouse",
    scheduledDate: d.scheduledDate.toISOString(),
    dispatchedAt: d.dispatchedAt ? d.dispatchedAt.toISOString() : null,
    deliveredAt: d.deliveredAt ? d.deliveredAt.toISOString() : null,
    driverName: d.driverName ?? null,
    vehicleNumber: d.vehicleNumber ?? null,
    carrierName: d.carrierName ?? null,
    receivedByName: d.receivedByName ?? null,
    status: d.status,
  }));
}

export async function createDelivery(
  context: TenantContext,
  input: CreateDeliveryPayloadInput
): Promise<DeliveryDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const order = await requireTenantSalesOrder(
    context.organizationId,
    input.salesOrderId
  );
  if (order.status !== "approved" && order.status !== "dispatched") {
    throw new ConflictError("Sales order must be approved before scheduling delivery");
  }
  const customer = await requireTenantCustomer(
    context.organizationId,
    String(order.customerId)
  );
  const addr = [
    customer.deliveryAddress?.line1,
    customer.deliveryAddress?.city,
    customer.deliveryAddress?.state,
  ]
    .filter(Boolean)
    .join(", ");

  const created = await DeliveryModel.create({
    organizationId: new Types.ObjectId(context.organizationId),
    deliveryNumber: input.deliveryNumber,
    salesOrderId: order._id,
    customerId: customer._id,
    warehouseId: order.warehouseId,
    scheduledDate: input.scheduledDate,
    driverName: input.driverName || null,
    vehicleNumber: input.vehicleNumber || null,
    carrierName: input.carrierName || null,
    deliveryAddressSummary: addr || null,
    status: input.driverName ? "assigned" : "scheduled",
    notes: input.notes || null,
    createdBy: new Types.ObjectId(context.userId),
    updatedBy: new Types.ObjectId(context.userId),
  });

  const list = await listDeliveries(context);
  return list.find((d) => d.id === String(created._id))!;
}

/**
 * Transitions a delivery status. When moving to "dispatched", atomically
 * deducts inventory via applyInventoryMovementTx("sales_dispatch") and updates
 * linked HarvestBatch traceability balances.
 */
export async function updateDeliveryStatus(
  context: TenantContext,
  deliveryId: string,
  input: UpdateDeliveryStatusInput
): Promise<DeliveryDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const delivery = await DeliveryModel.findOne({
    _id: new Types.ObjectId(deliveryId),
    deletedAt: null,
  });
  if (!delivery) throw new NotFoundError("Delivery not found");
  assertRecordBelongsToTenant(delivery.organizationId, context.organizationId);

  const order = await requireTenantSalesOrder(
    context.organizationId,
    String(delivery.salesOrderId)
  );
  const actorName = await resolveActorName(context.userId);

  await withTransaction(async (session) => {
    if (input.status === "dispatched" && !order.inventoryDeducted) {
      const orderLines = await SalesOrderItemModel.find(
        withTenantFilter(context.organizationId, { salesOrderId: order._id })
      );

      for (const line of orderLines) {
        let txnId: Types.ObjectId | null = null;
        if (line.inventoryItemId) {
          const moveRes = await applyInventoryMovementTx({
            context,
            transactionType: "sales_dispatch",
            itemId: String(line.inventoryItemId),
            warehouseId: String(order.warehouseId),
            quantity: line.orderedQuantity,
            referenceType: "delivery",
            referenceId: String(delivery._id),
            referenceCode: delivery.deliveryNumber,
            reason: `Sales dispatch for order ${order.orderNumber}`,
            actorName,
            session,
          });
          txnId = moveRes.transactions[0]?._id ?? null;
        }

        if (line.harvestBatchId) {
          const hb = await HarvestBatchModel.findOne({
            _id: line.harvestBatchId,
            organizationId: new Types.ObjectId(context.organizationId),
          });
          if (hb) {
            hb.currentQuantityKg = Math.max(
              0,
              Number((hb.currentQuantityKg - line.orderedQuantity).toFixed(2))
            );
            hb.status =
              hb.currentQuantityKg === 0 ? "dispatched" : "ready_for_dispatch";
            hb.dispatchReference = delivery.deliveryNumber;
            hb.dispatchedAt = new Date();
            hb.updatedBy = new Types.ObjectId(context.userId);
            await hb.save(session ? { session } : undefined);
          }
        }

        line.dispatchedQuantity = line.orderedQuantity;
        line.inventoryTransactionId = txnId;
        line.updatedBy = new Types.ObjectId(context.userId);
        await line.save(session ? { session } : undefined);
      }

      order.inventoryDeducted = true;
      order.status = "dispatched";
      order.dispatchedAt = new Date();
      order.updatedBy = new Types.ObjectId(context.userId);
      await order.save(session ? { session } : undefined);
    }

    if (input.status === "delivered") {
      delivery.deliveredAt = new Date();
      if (input.receivedByName) delivery.receivedByName = input.receivedByName;
      order.status = "delivered";
      order.deliveredAt = new Date();
      order.updatedBy = new Types.ObjectId(context.userId);
      await order.save(session ? { session } : undefined);
    }

    if (input.status === "dispatched") delivery.dispatchedAt = new Date();
    if (input.driverName) delivery.driverName = input.driverName;
    if (input.vehicleNumber) delivery.vehicleNumber = input.vehicleNumber;
    if (input.notes) delivery.notes = input.notes;
    delivery.status = input.status;
    delivery.updatedBy = new Types.ObjectId(context.userId);
    await delivery.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: `delivery.${input.status}`,
      resourceType: "delivery",
      resourceId: String(delivery._id),
      metadata: {
        deliveryNumber: delivery.deliveryNumber,
        orderNumber: order.orderNumber,
      },
      session: session ?? undefined,
    });
  });

  const list = await listDeliveries(context);
  return list.find((d) => d.id === String(delivery._id))!;
}

// ============================================================================
// Invoices, Payments & Sales Returns (Financial Consistency)
// ============================================================================

export async function listInvoices(
  context: TenantContext
): Promise<InvoiceDTO[]> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const [invoices, orders, customers] = await Promise.all([
    InvoiceModel.find(withTenantFilter(context.organizationId))
      .sort({ issueDate: -1 })
      .lean(),
    SalesOrderModel.find(withTenantFilter(context.organizationId))
      .select("orderNumber")
      .lean(),
    CustomerModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);
  const orderMap = new Map(orders.map((o) => [String(o._id), o.orderNumber]));
  const custMap = new Map(customers.map((c) => [String(c._id), c.name]));

  return (invoices as InvoiceDocument[]).map((i) => ({
    id: String(i._id),
    invoiceNumber: i.invoiceNumber,
    salesOrderId: String(i.salesOrderId),
    orderNumber: orderMap.get(String(i.salesOrderId)) ?? "SO",
    customerId: String(i.customerId),
    customerName: custMap.get(String(i.customerId)) ?? "Customer",
    issueDate: i.issueDate.toISOString(),
    dueDate: i.dueDate.toISOString(),
    subtotalAmount: i.subtotalAmount,
    discountAmount: i.discountAmount,
    taxAmount: i.taxAmount,
    totalAmount: i.totalAmount,
    paidAmount: i.paidAmount,
    creditedAmount: i.creditedAmount,
    balanceDue: i.balanceDue,
    isCreditSale: i.isCreditSale,
    status: i.status,
  }));
}

export async function createInvoice(
  context: TenantContext,
  input: CreateInvoicePayloadInput
): Promise<InvoiceDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const dup = await InvoiceModel.findOne(
    withTenantFilter(context.organizationId, {
      invoiceNumber: input.invoiceNumber,
    })
  ).lean();
  if (dup) {
    throw new ConflictError(`Invoice "${input.invoiceNumber}" already exists`);
  }

  const order = await requireTenantSalesOrder(
    context.organizationId,
    input.salesOrderId
  );
  const customer = await requireTenantCustomer(
    context.organizationId,
    String(order.customerId)
  );
  const issueDate = input.issueDate ?? new Date();
  const dueDate =
    input.dueDate ??
    new Date(
      issueDate.getTime() + (customer.paymentTermsDays || 30) * 86400000
    );

  const created = await withTransaction(async (session) => {
    const [inv] = await InvoiceModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          invoiceNumber: input.invoiceNumber,
          salesOrderId: order._id,
          customerId: customer._id,
          issueDate,
          dueDate,
          subtotalAmount: order.subtotalAmount,
          discountAmount: order.discountAmount,
          taxAmount: order.taxAmount,
          totalAmount: order.totalAmount,
          paidAmount: 0,
          creditedAmount: 0,
          balanceDue: order.totalAmount,
          currency: order.currency || "USD",
          isCreditSale: order.isCreditSale,
          status: "unpaid",
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    customer.outstandingBalance = Number(
      (customer.outstandingBalance + order.totalAmount).toFixed(2)
    );
    customer.updatedBy = new Types.ObjectId(context.userId);
    await customer.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "invoice.create",
      resourceType: "invoice",
      resourceId: String(inv._id),
      metadata: {
        invoiceNumber: inv.invoiceNumber,
        totalAmount: inv.totalAmount,
      },
      session: session ?? undefined,
    });

    return inv;
  });

  const list = await listInvoices(context);
  return list.find((i) => i.id === String(created._id))!;
}

export async function listPayments(
  context: TenantContext
): Promise<PaymentDTO[]> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const [payments, invoices, customers] = await Promise.all([
    PaymentModel.find(withTenantFilter(context.organizationId))
      .sort({ paymentDate: -1 })
      .lean(),
    InvoiceModel.find(withTenantFilter(context.organizationId))
      .select("invoiceNumber")
      .lean(),
    CustomerModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);
  const invMap = new Map(invoices.map((i) => [String(i._id), i.invoiceNumber]));
  const custMap = new Map(customers.map((c) => [String(c._id), c.name]));

  return (payments as PaymentDocument[]).map((p) => ({
    id: String(p._id),
    receiptNumber: p.receiptNumber,
    invoiceId: String(p.invoiceId),
    invoiceNumber: invMap.get(String(p.invoiceId)) ?? "INV",
    customerName: custMap.get(String(p.customerId)) ?? "Customer",
    paymentDate: p.paymentDate.toISOString(),
    amount: p.amount,
    method: p.method,
    reference: p.reference ?? null,
    recordedByName: p.recordedByName,
  }));
}

export async function recordSalesPayment(
  context: TenantContext,
  input: RecordPaymentPayloadInput
): Promise<PaymentDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const invoice = await InvoiceModel.findOne({
    _id: new Types.ObjectId(input.invoiceId),
    deletedAt: null,
  });
  if (!invoice) throw new NotFoundError("Invoice not found");
  assertRecordBelongsToTenant(invoice.organizationId, context.organizationId);

  if (input.amount > invoice.balanceDue + 0.01) {
    throw new ValidationError(
      `Payment amount (${input.amount.toFixed(2)}) exceeds invoice balance due (${invoice.balanceDue.toFixed(2)})`
    );
  }

  const customer = await requireTenantCustomer(
    context.organizationId,
    String(invoice.customerId)
  );
  const actorName = await resolveActorName(context.userId);

  const created = await withTransaction(async (session) => {
    const [pay] = await PaymentModel.create(
      [
        {
          organizationId: new Types.ObjectId(context.organizationId),
          receiptNumber: input.receiptNumber,
          invoiceId: invoice._id,
          salesOrderId: invoice.salesOrderId,
          customerId: customer._id,
          paymentDate: input.paymentDate ?? new Date(),
          amount: Number(input.amount.toFixed(2)),
          currency: invoice.currency || "USD",
          method: input.method,
          reference: input.reference || null,
          recordedByName: actorName,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );

    invoice.paidAmount = Number((invoice.paidAmount + input.amount).toFixed(2));
    invoice.balanceDue = Number(
      Math.max(
        0,
        invoice.totalAmount - invoice.paidAmount - invoice.creditedAmount
      ).toFixed(2)
    );
    invoice.status = invoice.balanceDue <= 0.01 ? "paid" : "partially_paid";
    invoice.updatedBy = new Types.ObjectId(context.userId);
    await invoice.save(session ? { session } : undefined);

    customer.outstandingBalance = Number(
      Math.max(0, customer.outstandingBalance - input.amount).toFixed(2)
    );
    customer.updatedBy = new Types.ObjectId(context.userId);
    await customer.save(session ? { session } : undefined);

    await recordAuditLog({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "payment.record",
      resourceType: "payment",
      resourceId: String(pay._id),
      metadata: {
        receiptNumber: pay.receiptNumber,
        invoiceNumber: invoice.invoiceNumber,
        amount: pay.amount,
      },
      session: session ?? undefined,
    });

    return pay;
  });

  const list = await listPayments(context);
  return list.find((p) => p.id === String(created._id))!;
}

export async function listSalesReturns(
  context: TenantContext
): Promise<SalesReturnDTO[]> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const [returns, orders, customers, products] = await Promise.all([
    SalesReturnModel.find(withTenantFilter(context.organizationId))
      .sort({ returnedAt: -1 })
      .lean(),
    SalesOrderModel.find(withTenantFilter(context.organizationId))
      .select("orderNumber")
      .lean(),
    CustomerModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
    ProductModel.find(withTenantFilter(context.organizationId))
      .select("name")
      .lean(),
  ]);
  const orderMap = new Map(orders.map((o) => [String(o._id), o.orderNumber]));
  const custMap = new Map(customers.map((c) => [String(c._id), c.name]));
  const prodMap = new Map(products.map((p) => [String(p._id), p.name]));

  return (returns as SalesReturnDocument[]).map((r) => ({
    id: String(r._id),
    returnNumber: r.returnNumber,
    salesOrderId: String(r.salesOrderId),
    orderNumber: orderMap.get(String(r.salesOrderId)) ?? "SO",
    customerName: custMap.get(String(r.customerId)) ?? "Customer",
    productName: prodMap.get(String(r.productId)) ?? "Product",
    quantityReturned: r.quantityReturned,
    creditAmount: r.creditAmount,
    restockToWarehouse: r.restockToWarehouse,
    reason: r.reason,
    returnedAt: r.returnedAt.toISOString(),
  }));
}

export async function createSalesReturn(
  context: TenantContext,
  input: SalesReturnPayloadInput
): Promise<SalesReturnDTO> {
  assertPermission(context.permissions, "sales.manage");
  await connectToDatabase();

  const order = await requireTenantSalesOrder(
    context.organizationId,
    input.salesOrderId
  );
  const line = await SalesOrderItemModel.findOne({
    _id: new Types.ObjectId(input.salesOrderItemId),
    salesOrderId: order._id,
    organizationId: new Types.ObjectId(context.organizationId),
    deletedAt: null,
  });
  if (!line) throw new NotFoundError("Sales order item not found");

  const returnableQty = line.dispatchedQuantity - line.returnedQuantity;
  if (input.quantityReturned > returnableQty + 1e-6) {
    throw new ConflictError(
      `Cannot return ${input.quantityReturned} — only ${returnableQty} dispatched units are returnable`
    );
  }

  const customer = await requireTenantCustomer(
    context.organizationId,
    String(order.customerId)
  );
  const actorName = await resolveActorName(context.userId);
  const returnId = new Types.ObjectId();

  await withTransaction(async (session) => {
    let txnId: Types.ObjectId | null = null;
    if (input.restockToWarehouse && line.inventoryItemId) {
      const moveRes = await applyInventoryMovementTx({
        context,
        transactionType: "sales_return",
        itemId: String(line.inventoryItemId),
        warehouseId: String(order.warehouseId),
        batchNumber: line.batchCodeSnapshot ?? undefined,
        quantity: input.quantityReturned,
        referenceType: "sales_return",
        referenceId: String(returnId),
        referenceCode: input.returnNumber,
        reason: `Sales return (${input.returnNumber}): ${input.reason}`,
        actorName,
        session,
      });
      txnId = moveRes.transactions[0]?._id ?? null;
    }

    line.returnedQuantity = Number(
      (line.returnedQuantity + input.quantityReturned).toFixed(4)
    );
    line.updatedBy = new Types.ObjectId(context.userId);
    await line.save(session ? { session } : undefined);

    const invoice = await InvoiceModel.findOne({
      salesOrderId: order._id,
      organizationId: new Types.ObjectId(context.organizationId),
      deletedAt: null,
    });
    if (invoice && input.creditAmount > 0) {
      invoice.creditedAmount = Number(
        (invoice.creditedAmount + input.creditAmount).toFixed(2)
      );
      invoice.balanceDue = Number(
        Math.max(
          0,
          invoice.totalAmount - invoice.paidAmount - invoice.creditedAmount
        ).toFixed(2)
      );
      if (invoice.balanceDue <= 0.01) invoice.status = "paid";
      invoice.updatedBy = new Types.ObjectId(context.userId);
      await invoice.save(session ? { session } : undefined);

      customer.outstandingBalance = Number(
        Math.max(0, customer.outstandingBalance - input.creditAmount).toFixed(2)
      );
      customer.updatedBy = new Types.ObjectId(context.userId);
      await customer.save(session ? { session } : undefined);
    }

    await SalesReturnModel.create(
      [
        {
          _id: returnId,
          organizationId: new Types.ObjectId(context.organizationId),
          returnNumber: input.returnNumber,
          salesOrderId: order._id,
          salesOrderItemId: line._id,
          customerId: customer._id,
          invoiceId: invoice?._id ?? null,
          productId: line.productId,
          harvestBatchId: line.harvestBatchId ?? null,
          quantityReturned: input.quantityReturned,
          creditAmount: input.creditAmount,
          restockToWarehouse: input.restockToWarehouse,
          warehouseId: order.warehouseId,
          inventoryTransactionId: txnId,
          reason: input.reason.trim(),
          returnedAt: new Date(),
          recordedByName: actorName,
          notes: input.notes || null,
          createdBy: new Types.ObjectId(context.userId),
          updatedBy: new Types.ObjectId(context.userId),
        },
      ],
      session ? { session } : undefined
    );
  });

  const list = await listSalesReturns(context);
  return list.find((r) => r.id === String(returnId))!;
}

// ============================================================================
// Sales Dashboard Analytics
// ============================================================================

export async function getSalesDashboardStats(
  context: TenantContext
): Promise<SalesDashboardStats> {
  assertPermission(context.permissions, "sales.view");
  await connectToDatabase();

  const [customers, orders, invoices, deliveries, returns] = await Promise.all([
    CustomerModel.find(withTenantFilter(context.organizationId)).lean(),
    SalesOrderModel.find(withTenantFilter(context.organizationId)).lean(),
    InvoiceModel.find(
      withTenantFilter(context.organizationId, { status: { $ne: "void" as const } })
    ).lean(),
    DeliveryModel.find(withTenantFilter(context.organizationId)).lean(),
    SalesReturnModel.find(withTenantFilter(context.organizationId)).lean(),
  ]);

  const custMap = new Map(customers.map((c) => [String(c._id), c.name]));
  const statusMap = new Map<string, number>();
  const revByCustMap = new Map<string, number>();
  let totalSalesRevenue = 0;

  for (const o of orders) {
    statusMap.set(o.status, (statusMap.get(o.status) ?? 0) + 1);
    if (o.status !== "cancelled") {
      totalSalesRevenue += o.totalAmount;
      const cName = custMap.get(String(o.customerId)) ?? "Customer";
      revByCustMap.set(cName, (revByCustMap.get(cName) ?? 0) + o.totalAmount);
    }
  }

  return {
    totalCustomers: customers.length,
    totalOrders: orders.length,
    pendingApprovalOrders: orders.filter(
      (o) => o.status === "pending_approval" || o.status === "draft"
    ).length,
    totalSalesRevenue: Number(totalSalesRevenue.toFixed(2)),
    totalInvoiced: Number(
      invoices.reduce((s, i) => s + i.totalAmount, 0).toFixed(2)
    ),
    totalCollected: Number(
      invoices.reduce((s, i) => s + i.paidAmount, 0).toFixed(2)
    ),
    totalOutstandingReceivables: Number(
      invoices.reduce((s, i) => s + i.balanceDue, 0).toFixed(2)
    ),
    activeDeliveries: deliveries.filter(
      (d) =>
        d.status === "scheduled" ||
        d.status === "assigned" ||
        d.status === "dispatched" ||
        d.status === "in_transit"
    ).length,
    totalReturnsAmount: Number(
      returns.reduce((s, r) => s + r.creditAmount, 0).toFixed(2)
    ),
    revenueByCustomer: Array.from(revByCustMap.entries()).map(
      ([customerName, revenue]) => ({
        customerName,
        revenue: Number(revenue.toFixed(2)),
      })
    ),
    ordersByStatus: Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      count,
    })),
  };
}
