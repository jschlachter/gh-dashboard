# GitHub OAuth Setup Instructions

## Step 1: Create GitHub OAuth App

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click **"New OAuth App"** (or "OAuth Apps" → "New OAuth App")
3. Fill in the application details:
   - **Application name**: `GitHub Dashboard (Dev)` (or your preferred name)
   - **Homepage URL**: `http://localhost:3000`
   - **Application description**: (optional) "Repository management dashboard"
   - **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
4. Click **"Register application"**

## Step 2: Copy Credentials

After creating the app:

1. Copy the **Client ID** - it will be displayed on the app page
2. Click **"Generate a new client secret"**
3. Copy the **Client Secret** (save it immediately - you won't see it again)

## Step 3: Update .env.local

Open [.env.local](file:///Users/jschlach/git/with-docker/.env.local) and replace the placeholders:

```env
GITHUB_CLIENT_ID=your_actual_client_id_from_step_2
GITHUB_CLIENT_SECRET=your_actual_client_secret_from_step_2
```

## Step 4: Generate NextAuth Secret

Run this command to generate a secure random secret:

```bash
openssl rand -base64 32
```

Copy the output and update [.env.local](file:///Users/jschlach/git/with-docker/.env.local):

```env
NEXTAUTH_SECRET=paste_the_generated_secret_here
```

## Step 5: Verify Configuration

Your [.env.local](file:///Users/jschlach/git/with-docker/.env.local) should look like this (with real values):

```env
GITHUB_CLIENT_ID=Ov23li...
GITHUB_CLIENT_SECRET=abc123...
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=xyz789...
HISTORICAL_DATA_PATH=.data/github-history.json
```

## Production Setup (When Deploying)

For production deployment (e.g., Vercel):

1. Create a **new** GitHub OAuth App for production:
   - **Homepage URL**: `https://your-domain.com`
   - **Authorization callback URL**: `https://your-domain.com/api/auth/callback/github`

2. Add environment variables in your deployment platform (Vercel dashboard):
   - `GITHUB_CLIENT_ID` (production app client ID)
   - `GITHUB_CLIENT_SECRET` (production app client secret)
   - `NEXTAUTH_URL` (e.g., `https://your-domain.com`)
   - `NEXTAUTH_SECRET` (generate a new one with `openssl rand -base64 32`)

## OAuth Scopes

The app requests these GitHub scopes (configured in [src/app/api/auth/[...nextauth]/route.ts](file:///Users/jschlach/git/with-docker/src/app/api/auth/[...nextauth]/route.ts)):

- `read:user` - Read user profile information
- `repo` - Access repositories (read-only for this app)
- `read:org` - Read organization membership

These scopes allow the dashboard to:
- View your profile
- List your repositories and organization repositories
- Fetch security advisories, Dependabot alerts, PRs, commits, and workflow runs

## Troubleshooting

### "redirect_uri_mismatch" Error

- Verify the callback URL in your GitHub OAuth app matches exactly: `http://localhost:3000/api/auth/callback/github`
- Check that `NEXTAUTH_URL` in `.env.local` matches: `http://localhost:3000`

### "Missing credentials" Error

- Ensure `.env.local` exists in the project root
- Verify all four required variables are set (CLIENT_ID, CLIENT_SECRET, NEXTAUTH_URL, NEXTAUTH_SECRET)
- Restart your Next.js dev server after updating `.env.local`

### Rate Limit Issues

- Authenticated requests have a limit of 5000 requests/hour
- The dashboard caches data with a 5-minute TTL to minimize API calls
- Rate limit status is displayed in the UI

---

**Setup Complete!** ✅ You can now proceed to Phase 2 (Foundational) tasks.
