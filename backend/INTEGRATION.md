# Audit Log integration

## 1. Mount the route in server.js or app.js

```js
const auditRoutes = require("./routes/AuditRoutes");
app.use("/api/audit-logs", auditRoutes);
```

## 2. Import the service in ProjectRoutes.js

```js
const { createAuditLog } = require("../services/auditService");
```

## 3. Add this after a commission payment has been saved

```js
await createAuditLog({
  req,
  action: "COMMISSION_PAYMENT_RECORDED",
  category: "Commission",
  description: `Commission payment recorded for ${project.projectName}`,
  target: {
    type: "Project",
    id: project._id,
    name: project.projectName,
  },
  before: {
    paidAmount: currentPaidAmount,
    outstandingAmount: currentOutstanding,
    status: currentOutstanding === totalAmount ? "Pending" : "Partially Paid",
  },
  after: {
    paidAmount: newPaidAmount,
    outstandingAmount: newOutstandingAmount,
    status: project.commission.status,
  },
  metadata: {
    paymentAmount: amount,
    paymentMethod: method,
    paymentReference: reference,
  },
});
```

Place the audit call after `await project.save()` so the log describes a completed database change. The service deliberately does not throw if audit storage fails, so a successful payment is not reversed by a logging problem.
