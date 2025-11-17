# 🎵 Spotify Now Playing SVG

[![Spotify Now Playing](https://sebastian-judicative-valorie.ngrok-free.dev/now-playing.svg)](https://sebastian-judicative-valorie.ngrok-free.dev/now-playing)

A lightweight Node.js service that displays your **current Spotify track** as a dynamic SVG image.  
Perfect for GitHub READMEs, portfolios, or anywhere you want a live “Now Playing” badge.

## 🚀 Features
- Fetches your **currently playing track** from Spotify using the Web API  
- Returns a clean, auto-updating **SVG**  
- Clickable SVG linking to your **Spotify profile**  
- Uses a stored **refresh token** to keep the service running without re-auth

## 📦 Setup
1. Create a Spotify application on the Spotify Dashboard  
2. Add your environment variables:
   - `SPOTIFY_CLIENT_ID`
   - `SPOTIFY_CLIENT_SECRET`
   - `SPOTIFY_REFRESH_TOKEN`
   - `SPOTIFY_PROFILE_URL`
3. Install dependencies:
   ```bash
   npm install
