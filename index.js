// require('dotenv').config();
// const express = require('express');
// const cors = require('cors');
// const bodyParser = require('body-parser');
// const Stripe = require('stripe');

// const app = express();
// const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2023-08-16' });
// app.use(express.json());
// app.use(cors());
// app.use(bodyParser.json());


// app.post('/get-payment-history', async (req, res) => {
//   try {
//     const { customerEmail } = req.body;
//     if (!customerEmail) return res.status(400).json({ error: 'Customer email required' });

//     const customers = await stripe.customers.list({ email: customerEmail, limit: 1 });
//     if (!customers.data.length) return res.status(404).json({ error: 'Customer not found' });

//     const customerId = customers.data[0].id;

//     const charges = await stripe.charges.list({ customer: customerId, limit: 20 });
//     const invoices = await stripe.invoices.list({ customer: customerId, limit: 20 });

//     const refunds = [];
//     charges.data.forEach(charge => {
//       if (charge.refunds && charge.refunds.data.length > 0) refunds.push(...charge.refunds.data);
//     });

//     const chargesWithReceipt = charges.data.map(c => ({
//       id: c.id,
//       amount: c.amount,
//       currency: c.currency,
//       status: c.status,
//       created: c.created,
//       receipt_url: c.receipt_url || null,
//     }));

//     const invoicesWithReceipt = invoices.data.map(i => ({
//       id: i.id,
//       amount_paid: i.amount_paid,
//       currency: i.currency,
//       status: i.status,
//       created: i.created,
//       receipt_url: i.hosted_invoice_url || null,
//     }));

//     res.json({ charges: chargesWithReceipt, invoices: invoicesWithReceipt, refunds });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: err.message });
//   }
// });



// // --------------------
// // New: Download receipt
// // --------------------
// app.get('/download-receipt', async (req, res) => {
//   try {
//     const { url } = req.query;
//     if (!url) return res.status(400).send('Receipt URL required');

//     // Fetch PDF from Stripe hosted_invoice_url
//     const response = await axios.get(url, { responseType: 'arraybuffer' });
//     const filename = `receipt_${Date.now()}.pdf`;

//     res.setHeader('Content-Type', 'application/pdf');
//     res.setHeader('Content-Disposition', `attachment; filename=${filename}`);
//     res.send(response.data);
//   } catch (err) {
//     console.error('Download error:', err);
//     res.status(500).send('Failed to download receipt');
//   }
// });


// app.use(express.json());

// app.post('/acuity-cancel', async (req, res) => {
//     console.log("Webhook payload:", req.body);

//     const appointmentId = req.body?.appointment?.id;
//     const clientEmail = req.body?.appointment?.email;

//     if (!clientEmail) return res.status(400).send('No client email found');

//     res.status(200).send('Webhook received');
// });

// app.post('/webhook/acuity-cancel', async (req, res) => {
//     try {
//         const appointment = req.body?.appointment;

//         if (!appointment) return res.status(400).send('No appointment data');

//         const appointmentId = appointment.id;
//         const clientEmail = appointment.email;

//         if (!clientEmail) return res.status(400).send('No client email');

//         // 1️⃣ Find Stripe customer by email
//         const customers = await stripe.customers.list({ email: clientEmail, limit: 1 });
//         if (!customers.data.length) return res.status(404).send('Customer not found in Stripe');

//         const customerId = customers.data[0].id;

//         // 2️⃣ Find related charge (metadata.appointmentId must be set during payment)
//         const charges = await stripe.charges.list({ customer: customerId, limit: 20 });
//         const chargeToRefund = charges.data.find(c => c.metadata?.appointmentId == appointmentId);

//         if (!chargeToRefund) return res.status(404).send('Charge not found for this appointment');

//         // 3️⃣ Refund the charge
//         const refund = await stripe.refunds.create({ charge: chargeToRefund.id });

//         console.log(`Refund successful for appointment ${appointmentId}:`, refund.id);
//         res.status(200).send('Refund processed');
//     } catch (err) {
//         console.error('Webhook error:', err);
//         res.status(500).send('Internal server error');
//     }
// });
// // --------------------
// // 3. Start server
// // --------------------
// const PORT = process.env.PORT || 3000;
// app.listen(PORT, () => console.log(`Server running on port ${PORT}`));



// Node.js + Express
const express = require('express');
const Stripe = require('stripe');
const app = express();
const stripe = Stripe('YOUR_STRIPE_SECRET_KEY');

app.use(express.json());

app.post('/get-refunds', async (req, res) => {
  try {
    const { customerEmail } = req.body;
    if (!customerEmail) return res.status(400).json({ error: 'Customer email required' });

    // 1️⃣ Get customer by email
    const customers = await stripe.customers.list({ email: customerEmail, limit: 1 });
    if (!customers.data.length) return res.status(404).json({ error: 'Customer not found' });

    const customerId = customers.data[0].id;

    // 2️⃣ Get all charges with pagination
    let allCharges = [];
    let hasMore = true;
    let lastId = null;

    while (hasMore) {
      const response = await stripe.charges.list({ customer: customerId, limit: 100, starting_after: lastId });
      allCharges.push(...response.data);
      hasMore = response.has_more;
      if (hasMore) lastId = response.data[response.data.length - 1].id;
    }

    // 3️⃣ Collect all refunds
    const refunds = [];
    allCharges.forEach(charge => {
      if (charge.refunds && charge.refunds.data.length > 0) {
        charge.refunds.data.forEach(r => refunds.push({
          refundId: r.id,
          chargeId: charge.id,
          amount: r.amount,
          currency: r.currency,
          status: r.status,
          created: r.created,
          reason: r.reason || null,
        }));
      }
    });

    res.json({ refunds });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(3000, () => console.log('Server running on port 3000'));
