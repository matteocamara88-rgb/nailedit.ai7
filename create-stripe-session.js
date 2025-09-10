// Vercel Serverless Function - LIVE PRODUCTION MODE
// This is our secure backend endpoint for processing real payments.

// Import the official Stripe library with live secret key
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Production validation
if (!process.env.STRIPE_SECRET_KEY) {
  console.error('STRIPE_SECRET_KEY environment variable is not set');
}

if (!process.env.STRIPE_SECRET_KEY?.startsWith('sk_live_')) {
  console.warn('WARNING: Not using live Stripe key. Payments may not work in production.');
}

module.exports = async (req, res) => {
  // We only accept POST requests to this endpoint
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end('Method Not Allowed');
  }

  try {
    const { plan, priceId } = req.body;

    // Validate required fields
    if (!plan || !priceId) {
      console.error('Missing required fields:', { plan, priceId });
      return res.status(400).json({ error: 'Plan and Price ID are required.' });
    }

    // Validate Price ID format for live payments
    if (!priceId.startsWith('price_')) {
      console.error('Invalid Price ID format:', priceId);
      return res.status(400).json({ error: 'Invalid Price ID format.' });
    }

    const YOUR_DOMAIN = 'https://nailed-it-aiif.vercel.app'; // Your live Vercel domain

    console.log('Creating Stripe session for:', { plan, priceId });

    // Create a Checkout Session with Stripe - LIVE PAYMENTS
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: 'payment',
      // On success, Stripe will redirect the user to your thank you page.
      // We pass the plan details in the URL so the thank you page knows what was purchased.
      success_url: `${YOUR_DOMAIN}/thankyou.html?plan=${plan}&credits=${getCreditsForPlan(plan)}&order={CHECKOUT_SESSION_ID}`,
      // If the user cancels, they are sent back to the sales page.
      cancel_url: `${YOUR_DOMAIN}/sales.html`,
      // Production metadata for tracking
      metadata: {
        plan: plan,
        credits: getCreditsForPlan(plan).toString(),
        domain: YOUR_DOMAIN
      }
    });

    console.log('Stripe session created successfully:', session.id);

    // Send the session ID back to the frontend
    res.status(200).json({ id: session.id });

  } catch (err) {
    console.error('Stripe Error Details:', {
      message: err.message,
      type: err.type,
      code: err.code,
      statusCode: err.statusCode
    });
    
    // Send detailed error for debugging
    res.status(500).json({ 
      error: 'Payment processor error. Please try again or contact support.',
      debug: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

// Helper function to determine credits based on the plan name
function getCreditsForPlan(plan) {
    switch (plan) {
        case 'basic': return 50;
        case 'pro': return 200;
        case 'unlimited': return 999999;
        default: return 0;
    }
}
