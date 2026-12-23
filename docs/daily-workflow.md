# Daily workflow for integrators

FleetERP runs the business around a GPS tracking platform. Keep live tracking
in Wialon, Navixy, Traccar or your existing platform; use FleetERP for the
customers, devices, SIM cards, installation work and billing around it.

The usual flow is **receive stock → complete a job → post the invoice → bill
the ongoing subscription**. Every step below uses the web application; the
available actions depend on the signed-in user's permissions.

## 1. Prepare the shared records

Set up these records before the first installation:

1. **Customers**, with their price levels and any divisions.
2. **Asset names, types and locations**, plus **SIM providers and types**.
3. **Products** and their prices for the hardware and services you sell.
4. **Task types** for each kind of job. Set **On completion** to the asset
   change the work performs. Set **Billed as** to a service product when a
   completed job should be invoiced.
5. **Contracts** when a customer has negotiated rates instead of the standard
   product or price-level rates.

These shared records keep the job, invoice and subscription linked instead of
re-entering the same customer, device and price on each document.

## 2. Receive and track stock

FleetERP tracks individual devices and SIM cards, not warehouse quantities.

For devices, create or import **Assets** with their model, type, serial number
and IMEI. Add the customer, vehicle reference, installation details and status
when they are known. An unallocated device can remain without a customer until
a job assigns it.

For a SIM delivery:

1. Create a **SIM cards received** batch with its provider, type, quantity,
   serial prefix and start number, and ICCID prefix.
2. Check the derived range, then choose **Post batch**. FleetERP creates one
   Blank SIM card per unit, with its serial, ICCID and received date.
3. Use activation and deactivation batches for carrier work. **Send to
   carrier** queues the request through the configured SMTP account; after the
   carrier confirms, **Mark activated** or **Mark deactivated** updates the
   SIMs and their dates.

Review a receive before posting it: only an unposted batch can be cancelled.
Use the SIM card views and the **SIM cards on assets** report to reconcile
stock and installed cards.

## 3. Complete the installation or service job

1. Create a **Job form** with the task, customer, vehicle, technician and work
   details. Select the old or new asset required by the task and complete the
   checklist and signatures.
2. Move it through **Prepared → Signed → Programmed → Completed**. A form can
   move back one step before completion, but cannot skip forward.
3. Completion applies the task's **On completion** action to the asset and
   writes the asset history in the same transaction. The completed form then
   closes to edits and deletion.
4. If the task has a **Billed as** product, users allowed to invoice receive a
   notification that the form is ready.

Create a new form for later work instead of reopening a completed one.

## 4. Raise, post and settle the invoice

For a billable job, open the completed form and choose **Raise invoice**.
FleetERP creates an Unposted invoice with one service line from the task's
**Billed as** product. Pricing uses the customer's current contract rate, then
price-level or product pricing. Add any hardware sold separately to the draft;
the job form does not decide whether the device was sold.

Check the customer, lines, totals and due date, then choose **Post invoice**.
Posting requires at least one line and freezes the document and its lines.
Print or email the PDF through the configured workspace SMTP account.

Record settlement with **Mark paid**, which creates a payment for the remaining
balance, or enter payment records individually. To correct a Posted invoice,
raise a **Credit note**, adjust the draft and post it. An Unposted or Pending
invoice can instead be cancelled. Invoices can also be entered directly or
created from an Approved quotation with **Convert to invoice**.

## 5. Bill the ongoing subscription

1. Create an **Active subscription** for the customer, optionally linked to a
   division, job form and contract.
2. Set its interval and **Next run** date. That date determines the billing day
   and period, so move it forward before reactivating a paused subscription.
3. Add subscription lines with products, quantities and descriptions. Each run
   uses the active contract rate, then the line's stored price level, then the
   product price. If the line has no product, the run keeps its stored price.
4. Choose **Bill now** for an immediate run, or leave due subscriptions to the
   worker. One run creates one Unposted invoice for the subscription and
   advances its next run date.

The worker bills due Active subscriptions every night at 02:00 server time. A
failure on one subscription does not stop the others and is retried on a later
run. Users allowed to post invoices receive a run notification when invoices
are raised or failures occur. Review and post the new drafts as above.

At the end of the day, check open job forms, billing notifications, Unposted
invoices and subscription failures. Those queues connect the field work to the
money still to be collected.
