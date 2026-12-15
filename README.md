<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/ca11a7f8-605f-476b-9683-62ce50ff1198

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Supabase backend setup

1. Copy `.env.example` to `.env.local` and add the public Supabase URL and anonymous key.
2. Create or link a Supabase project:
   `npx supabase link --project-ref <project-ref>`
3. Apply migrations:
   `npx supabase db push`
4. Deploy Edge Functions:
   `npx supabase functions deploy place-trade`
   `npx supabase functions deploy settle-trade`
   `npx supabase functions deploy initiate-deposit --no-verify-jwt`
   `npx supabase functions deploy get-deposit-status --no-verify-jwt`
   `npx supabase functions deploy mpesa-callback --no-verify-jwt`
   `npx supabase functions deploy request-withdrawal`
   `npx supabase functions deploy market-data-health`
5. Configure server-only secrets in Supabase:
   `npx supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<key> MPESA_ENVIRONMENT=production MPESA_CONSUMER_KEY=<key> MPESA_CONSUMER_SECRET=<secret> MPESA_SHORTCODE=<shortcode> MPESA_PASSKEY=<passkey> MPESA_CALLBACK_URL=<public-url> MPESA_KES_PER_USD=130 SETTLEMENT_WORKER_SECRET=<secret>`

Never commit or expose `SUPABASE_SERVICE_ROLE_KEY`, Daraja secrets, or passkeys in `VITE_*` variables.
