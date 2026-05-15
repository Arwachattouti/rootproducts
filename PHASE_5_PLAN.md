# Phase 5 Implementation Plan - Advanced Features & Operations

## Overview
Phase 5 adds critical operational features that scale the business: PDF invoice generation, SMS notifications, inventory management, and return/refund system.

**Target Completion**: May 15, 2026  
**Priority**: High Impact Features for Production Readiness

---

## Phase 5 Scope

### 1. PDF Invoice Generation (HIGH PRIORITY)
- **Impact**: Customers and admins need invoices for accounting, shipping, and records
- **Features**:
  - Generate PDF invoice on order creation
  - Store invoice URL on order document
  - Endpoint to retrieve/download invoice
  - Email invoice with order confirmation
  - Admin can regenerate invoice anytime

**Files to Create/Modify**:
- `backend/src/utils/invoiceService.ts` (NEW)
- `backend/src/controllers/OrderController.ts` (add invoice generation on create)
- `backend/src/routes/OrderRoutes.ts` (add GET /orders/:id/invoice route)
- `frontend/src/pages/OrderDetails.tsx` (add invoice download button)
- `frontend/src/pages/admin/AdminOrders.tsx` (add invoice view/regenerate)

**Dependencies to Add**:
- `pdfkit` - PDF generation
- `cloudinary` SDK - Store PDFs

---

### 2. SMS Notifications (HIGH PRIORITY)
- **Impact**: Customers get instant order status updates without checking email
- **Features**:
  - Send SMS when order status changes (confirmed, shipped, delivered)
  - Send SMS for payment collected (COD)
  - SMS reminder for abandoned carts (optional)
  - Track SMS delivery status

**Files to Create/Modify**:
- `backend/src/utils/smsService.ts` (NEW)
- `backend/src/controllers/OrderController.ts` (trigger SMS on status update)
- `backend/src/models/OrderModel.ts` (add smsSent field)
- `backend/src/routes/OrderRoutes.ts` (add POST /orders/:id/send-sms admin action)
- `frontend/src/pages/admin/AdminOrders.tsx` (add "Send SMS" button)

**Dependencies to Add**:
- `twilio` - SMS provider

---

### 3. Inventory Management System (MEDIUM PRIORITY)
- **Impact**: Prevent overselling, automated low-stock alerts
- **Features**:
  - Low-stock alerts (configurable threshold)
  - Automatic email alert to admin when stock < threshold
  - Inventory forecasting based on sales velocity
  - Stock reservation during checkout (prevent race conditions)
  - Inventory analytics dashboard

**Files to Create/Modify**:
- `backend/src/utils/inventoryService.ts` (NEW)
- `backend/src/models/InventoryAlertModel.ts` (NEW)
- `backend/src/controllers/InventoryController.ts` (NEW)
- `backend/src/routes/InventoryRoutes.ts` (NEW)
- `frontend/src/pages/admin/AdminInventory.tsx` (NEW)

---

### 4. Return & Refund Management System (MEDIUM PRIORITY)
- **Impact**: Customer satisfaction, handling product issues
- **Features**:
  - Customer initiates return request from order
  - Return reason and photos
  - Admin approves/rejects return
  - Automatic refund on approval (for card payments)
  - Return shipping label generation
  - Inventory recount on return completion

**Files to Create/Modify**:
- `backend/src/models/ReturnModel.ts` (NEW)
- `backend/src/controllers/ReturnController.ts` (NEW)
- `backend/src/routes/ReturnRoutes.ts` (NEW)
- `frontend/src/pages/CustomerReturns.tsx` (NEW)
- `frontend/src/pages/admin/AdminReturns.tsx` (NEW)

---

### 5. Enhanced Email Templates (LOW PRIORITY)
- **Impact**: Better customer communication, brand consistency
- **Features**:
  - HTML email templates with logo and branding
  - Order confirmation with items and tracking
  - Shipping notification with tracking link
  - Delivery confirmation
  - Payment received (COD) notification

**Files to Create/Modify**:
- `backend/src/utils/emailTemplates.ts` (NEW - replace inline templates)
- `backend/src/utils/emailService.ts` (update to use templates)

---

## Implementation Priority Order

1. ✅ **PDF Invoice** (Days 1-2) - Foundational for business
2. ✅ **SMS Notifications** (Days 2-3) - Core customer communication
3. ⏳ **Inventory Management** (Days 3-4) - Operational efficiency
4. ⏳ **Return/Refund System** (Days 4-5) - Customer satisfaction
5. ⏳ **Email Templates** (Day 5) - Polish

---

## Environment Variables Needed

```bash
# SMS (Twilio)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=

# PDF Storage
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Inventory Alerts
INVENTORY_ALERT_THRESHOLD=10
INVENTORY_ALERT_EMAIL=admin@example.com
```

---

## Database Changes

### OrderModel - Add Fields
```typescript
invoiceUrl?: string;          // PDF invoice Cloudinary URL
invoiceGeneratedAt?: Date;    // Track invoice generation
smsSent?: boolean;            // Track if SMS was sent
smsPhoneNumber?: string;      // Phone used for SMS
```

### ProductModel / VariationSchema - Add Fields
```typescript
reservedStock?: number;       // Stock reserved during checkout
alertThreshold?: number;      // Low-stock alert threshold
```

### NEW: InventoryAlertModel
```typescript
product: ObjectId;
variation?: ObjectId;
currentStock: number;
alertType: 'low_stock' | 'out_of_stock';
sentAt: Date;
acknowledged: boolean;
```

### NEW: ReturnModel
```typescript
order: ObjectId;
reason: 'defective' | 'wrong_item' | 'not_as_described' | 'changed_mind';
photos: string[];
status: 'requested' | 'approved' | 'rejected' | 'in_transit' | 'received' | 'completed';
refundAmount: number;
returnShippingLabel?: string;
notes: string;
createdAt: Date;
```

---

## API Endpoints to Add

### PDF Invoices
- `GET /api/orders/:id/invoice` - Download invoice PDF
- `POST /api/orders/:id/regenerate-invoice` - Admin: regenerate invoice

### SMS
- `POST /api/orders/:id/send-sms` - Admin: manually send status SMS
- `GET /api/orders/:id/sms-status` - Check SMS delivery

### Inventory
- `GET /api/inventory/alerts` - List low-stock alerts
- `GET /api/inventory/analytics` - Inventory health
- `PUT /api/products/:id/set-alert-threshold` - Admin: configure threshold
- `PATCH /api/inventory/alerts/:id/acknowledge` - Admin: mark alert read

### Returns
- `POST /api/orders/:id/return-request` - Customer: create return
- `GET /api/returns/my-returns` - Customer: view their returns
- `GET /api/returns` - Admin: all returns
- `PUT /api/returns/:id/approve` - Admin: approve return
- `PUT /api/returns/:id/reject` - Admin: reject return
- `PATCH /api/returns/:id/mark-received` - Admin: mark items received

---

## Frontend Components to Create

### Customer-Facing
- `OrderDetails.tsx` - Enhanced with invoice download, tracking, return button
- `CustomerReturns.tsx` - View and manage returns
- `ReturnForm.tsx` - Create return request with photos

### Admin-Facing
- `AdminInventory.tsx` - Low-stock alerts, inventory forecasting
- `AdminReturns.tsx` - Manage return requests (approve, reject, generate labels)
- Enhanced `AdminOrders.tsx` - Add invoice regenerate, SMS button

---

## Testing Checklist - Phase 5

### PDF Invoices
- [ ] Create order → Invoice PDF generated
- [ ] Invoice contains all order details, items, totals
- [ ] Invoice has company logo and branding
- [ ] Customer can download from order details page
- [ ] Admin can regenerate invoice anytime
- [ ] Invoice emailed with order confirmation

### SMS Notifications
- [ ] Order confirmed → SMS sent to customer phone
- [ ] Order shipped → SMS with tracking link sent
- [ ] Admin can manually send SMS from order modal
- [ ] SMS delivery tracked (delivery report)
- [ ] Invalid phone number → graceful error

### Inventory
- [ ] Product stock < threshold → alert created
- [ ] Admin receives email alert
- [ ] Inventory analytics page shows health metrics
- [ ] Low-stock products highlighted in admin dashboard
- [ ] Stock updates trigger alerts properly

### Returns
- [ ] Customer creates return from order details
- [ ] Admin sees return in admin panel
- [ ] Admin approves/rejects with reason
- [ ] Approval triggers refund for card payments
- [ ] Return shipping label generated
- [ ] Stock restored when return marked received

---

## Security Considerations

- PDF invoices must be accessible only to order owner or admin
- Return photos uploaded to Cloudinary with virus scanning
- SMS phone numbers encrypted in database
- Refund operations logged and auditable
- Return approval requires admin authentication

---

## Performance Impact

| Feature | Improvement | Metric |
|---------|-------------|--------|
| PDF Caching | Reuse generated invoices | Zero regeneration unless changed |
| SMS Queue | Non-blocking async sends | Don't block order flow |
| Inventory Alerts | Batch processing | Run hourly, not per-order |
| Return Management | Async refund processing | Handle card refunds in background |

---

## What Comes After Phase 5

**Phase 6 - Advanced Personalization & Automation**:
- Product recommendations (AI/ML based)
- Personalized email campaigns
- Automated re-engagement emails
- Customer segmentation
- Loyalty/rewards program

**Phase 7 - Multi-Channel & Scale**:
- WhatsApp Business API integration
- Instagram/Facebook Messenger integration
- Marketplace integration (local platforms)
- Bulk operations API
- Export/reporting tools

---

**Generated**: May 1, 2026  
**Status**: PHASE 5 PLANNING  
**Next**: Begin implementation Day 1 - PDF Invoices

