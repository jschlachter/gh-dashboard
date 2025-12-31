# GitHub Dashboard

A unified dashboard for GitHub repository insights. View your repositories through multiple perspectives, access helpful explanations, and uncover meaningful insights about activity, structure, and trends—all in one place. Designed to help users quickly understand and manage their GitHub projects.

## Features

- **Real-time Repository Insights** — Monitor commits, pull requests, workflows, and security alerts
- **Customizable Tiles** — Drag-and-drop dashboard layout with persistent preferences
- **GitHub OAuth Integration** — Secure authentication with your GitHub account
- **Dark Mode Support** — Seamless theme switching
- **Responsive Design** — Works on desktop, tablet, and mobile

## Getting Started

### Prerequisites

- Node.js 18.x or later
- pnpm, npm, yarn, or bun
- A GitHub account
- GitHub OAuth App credentials (see setup below)

### Installation

1. Clone the repository:

```bash
git clone https://github.com/jschlachter/gh-dashboard.git
cd gh-dashboard
```

2. Install dependencies:

```bash
pnpm install
# or
npm install
# or
yarn install
```

### GitHub OAuth Setup

To authenticate with GitHub, you need to create a GitHub OAuth App:

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click **New OAuth App**
3. Fill in the application details:
   - **Application name:** GitHub Dashboard (or your preferred name)
   - **Homepage URL:** `http://localhost:3000`
   - **Authorization callback URL:** `http://localhost:3000/api/auth/callback/github`
4. Click **Register application**
5. Copy your **Client ID** and generate a new **Client Secret**

For detailed instructions, see [GITHUB_OAUTH_SETUP.md](./GITHUB_OAUTH_SETUP.md).

### Environment Variables

Create a `.env.local` file in the root directory:

```bash
# GitHub OAuth
GITHUB_ID=your_github_client_id
GITHUB_SECRET=your_github_client_secret

# NextAuth
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your_nextauth_secret
```

To generate a secure `NEXTAUTH_SECRET`:

```bash
openssl rand -base64 32
```

### Running the Application

Start the development server:

```bash
pnpm dev
# or
npm run dev
# or
yarn dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. You'll be prompted to sign in with GitHub.

### Building for Production

```bash
pnpm build
pnpm start
```

## Project Structure

```
app/                    # Next.js App Router
  api/                  # API routes
  components/           # App-level components
  dashboard/            # Dashboard page
components/             # Reusable UI components
  ui/                   # UI primitives (button, card, etc.)
hooks/                  # Custom React hooks
lib/                    # Utilities and helpers
types/                  # TypeScript type definitions
public/                 # Static assets
```

## Technology Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Authentication:** NextAuth.js
- **UI Components:** Radix UI primitives
- **State Management:** React Context + Hooks

## Learn More

To learn more about the technologies used in this project:

- [Next.js Documentation](https://nextjs.org/docs)
- [NextAuth.js Documentation](https://next-auth.js.org)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [GitHub REST API Documentation](https://docs.github.com/en/rest)

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme).

Make sure to add your environment variables in the Vercel dashboard before deploying.

Check out the [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
