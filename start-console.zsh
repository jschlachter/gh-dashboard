#!/bin/zsh

# Start a local Convex console for development.
echo "🚀 Starting development dashboard..."

echo "📊 Creating tmux session..."
tmux new-session -d -s dashboard 

echo "⚛️  Opening Next.js app window..."
tmux new-window -t dashboard:2 -n 'Next.js App' 'pnpm run dev'

echo "✅ Dashboard ready! Attaching to session..."
tmux a -t dashboard:1