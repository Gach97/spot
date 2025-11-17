require('dotenv').config();
const fs = require('fs');
const axios = require('axios');
const express = require('express');
const querystring = require('querystring');

// --- CONFIGURATION ---
const PORT = 8880;
const {
    SPOTIFY_CLIENT_ID: clientId,
    SPOTIFY_CLIENT_SECRET: clientSecret,
    SPOTIFY_REFRESH_TOKEN: refreshToken,
    SPOTIFY_REDIRECT_URI: redirectUri
} = process.env;


/**
 * The main function.
 * It checks if a refresh token exists. If not, it starts the one-time auth.
 * If it does, it starts the server to handle requests.
 */
async function main() {
    if (!clientId || !clientSecret) {
        console.error("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
        console.error("!!! ERROR: Make sure SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are in your .env file.");
        console.error("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
        return;
    }

    // If we don't have a refresh token, we need to get one.
    if (!refreshToken) {
        return startOneTimeAuth();
    }

    // If we have a token, start the server.
    startServer();
}


/**
 * Starts the Express server to handle requests.
 */
function startServer() {
    const app = express();

    // SVG endpoint for GitHub README
    app.get('/now-playing.svg', async (req, res) => {
        const svg = await getNowPlayingSVG();
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.send(svg);
    });

    app.listen(PORT, () => {
        console.log('----------------------------------------------------------');
        console.log(`✅ Server is running on http://localhost:${PORT}`);
        console.log(`📊 HTML View: http://localhost:${PORT}/now-playing`);
        console.log(`🎨 SVG for GitHub: http://localhost:${PORT}/now-playing.svg`);
        console.log('----------------------------------------------------------');
    });
}


/**
 * Creates an SVG representation of the currently playing song.
 */
async function getNowPlayingSVG() {
    const accessToken = await getAccessToken();

    try {
        // Get currently playing track
        const trackResponse = await axios.get('https://api.spotify.com/v1/me/player/currently-playing', {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        // Get user profile
        const profileResponse = await axios.get('https://api.spotify.com/v1/me', {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        const profileUrl = profileResponse.data.external_urls.spotify;
        const displayName = profileResponse.data.display_name;

        // If nothing is playing
        if (trackResponse.status === 204 || !trackResponse.data || !trackResponse.data.item) {
            return generateNotPlayingSVG(displayName, profileUrl);
        }

        const track = trackResponse.data.item;
        const artists = track.artists.map(a => a.name).join(', ');
        const albumArt = track.album.images[0]?.url;

        // Get album art as base64
        let albumArtBase64 = '';
        try {
            const imageResponse = await axios.get(albumArt, { responseType: 'arraybuffer' });
            albumArtBase64 = `data:image/jpeg;base64,${Buffer.from(imageResponse.data).toString('base64')}`;
        } catch (e) {
            console.error('Error fetching album art:', e.message);
        }

        return generatePlayingSVG(track.name, artists, track.album.name, albumArtBase64, displayName, profileUrl, track.external_urls.spotify);

    } catch (error) {
        console.error('Error fetching now playing:', error.response ? error.response.data : error.message);
        return generateErrorSVG();
    }
}


/**
 * Generates SVG for when a song is playing.
 */
function generatePlayingSVG(trackName, artists, albumName, albumArt, displayName, profileUrl, trackUrl) {
    // Truncate text if too long
    const truncate = (str, maxLen) => str.length > maxLen ? str.substring(0, maxLen - 3) + '...' : str;
    
    trackName = truncate(trackName, 35);
    artists = truncate(artists, 40);
    albumName = truncate(albumName, 40);

    return `
<svg width="480" height="140" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <defs>
        <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#1DB954;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#1ed760;stop-opacity:1" />
        </linearGradient>
        <clipPath id="round">
            <rect x="0" y="0" width="480" height="140" rx="12" ry="12"/>
        </clipPath>
    </defs>
    
    <!-- Background -->
    <rect width="480" height="140" fill="#191414" clip-path="url(#round)"/>
    
    <!-- Album Art -->
    <clipPath id="albumClip">
        <rect x="16" y="16" width="108" height="108" rx="8" ry="8"/>
    </clipPath>
    <image href="${albumArt}" x="16" y="16" width="108" height="108" clip-path="url(#albumClip)"/>
    
    <!-- Spotify Icon & Label -->
    <circle cx="446" cy="24" r="18" fill="url(#grad)"/>
    <text x="446" y="29" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="16" fill="#191414" text-anchor="middle" font-weight="bold">♫</text>
    
    <!-- Now Playing Badge -->
    <rect x="140" y="20" width="90" height="20" rx="10" fill="#1DB954" opacity="0.9"/>
    <text x="185" y="34" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="11" fill="white" text-anchor="middle" font-weight="600">NOW PLAYING</text>
    
    <!-- Track Name -->
    <text x="140" y="58" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="18" fill="white" font-weight="bold">
        ${escapeXml(trackName)}
    </text>
    
    <!-- Artist -->
    <text x="140" y="82" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="14" fill="#b3b3b3" font-weight="500">
        ${escapeXml(artists)}
    </text>
    
    <!-- Album -->
    <text x="140" y="102" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="12" fill="#888888">
        ${escapeXml(albumName)}
    </text>
    
    <!-- Profile Info -->
    <text x="140" y="122" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="11" fill="#666666">
        Listening as ${escapeXml(displayName || 'Spotify User')}
    </text>
    
    <!-- Animated Equalizer -->
    <g transform="translate(16, 130)">
        <rect x="0" y="0" width="3" height="8" fill="#1DB954" rx="1.5">
            <animate attributeName="height" values="8;4;8;6;8" dur="1s" repeatCount="indefinite"/>
            <animate attributeName="y" values="0;4;0;2;0" dur="1s" repeatCount="indefinite"/>
        </rect>
        <rect x="5" y="2" width="3" height="6" fill="#1DB954" rx="1.5">
            <animate attributeName="height" values="6;8;6;4;6" dur="1.1s" repeatCount="indefinite"/>
            <animate attributeName="y" values="2;0;2;4;2" dur="1.1s" repeatCount="indefinite"/>
        </rect>
        <rect x="10" y="1" width="3" height="7" fill="#1DB954" rx="1.5">
            <animate attributeName="height" values="7;5;7;8;7" dur="0.9s" repeatCount="indefinite"/>
            <animate attributeName="y" values="1;3;1;0;1" dur="0.9s" repeatCount="indefinite"/>
        </rect>
    </g>
</svg>
    `.trim();
}


/**
 * Generates SVG for when nothing is playing.
 */
function generateNotPlayingSVG(displayName, profileUrl) {
    return `
<svg width="480" height="140" xmlns="http://www.w3.org/2000/svg">
    <defs>
        <clipPath id="round">
            <rect x="0" y="0" width="480" height="140" rx="12" ry="12"/>
        </clipPath>
    </defs>
    
    <!-- Background -->
    <rect width="480" height="140" fill="#191414" clip-path="url(#round)"/>
    
    <!-- Spotify Icon -->
    <circle cx="240" cy="50" r="24" fill="#535353"/>
    <text x="240" y="58" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="20" fill="#191414" text-anchor="middle" font-weight="bold">♫</text>
    
    <!-- Message -->
    <text x="240" y="95" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="16" fill="#b3b3b3" text-anchor="middle" font-weight="600">
        Not currently playing
    </text>
    
    <text x="240" y="115" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="12" fill="#666666" text-anchor="middle">
        ${escapeXml(displayName || 'Spotify User')} • Start playing on Spotify
    </text>
</svg>
    `.trim();
}


/**
 * Generates SVG for error state.
 */
function generateErrorSVG() {
    return `
<svg width="480" height="140" xmlns="http://www.w3.org/2000/svg">
    <defs>
        <clipPath id="round">
            <rect x="0" y="0" width="480" height="140" rx="12" ry="12"/>
        </clipPath>
    </defs>
    
    <rect width="480" height="140" fill="#191414" clip-path="url(#round)"/>
    
    <circle cx="240" cy="50" r="24" fill="#535353"/>
    <text x="240" y="58" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="20" fill="#191414" text-anchor="middle">⚠</text>
    
    <text x="240" y="95" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="16" fill="#b3b3b3" text-anchor="middle" font-weight="600">
        Error loading Spotify data
    </text>
    
    <text x="240" y="115" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="12" fill="#666666" text-anchor="middle">
        Please try again later
    </text>
</svg>
    `.trim();
}


/**
 * Escapes XML special characters.
 */
function escapeXml(unsafe) {
    return unsafe.replace(/[<>&'"]/g, (c) => {
        switch (c) {
            case '<': return '&lt;';
            case '>': return '&gt;';
            case '&': return '&amp;';
            case '\'': return '&apos;';
            case '"': return '&quot;';
        }
    });
}


/**
 * Fetches the currently playing song and returns it as HTML.
 */
async function getNowPlaying() {
    const accessToken = await getAccessToken();

    try {
        const trackResponse = await axios.get('https://api.spotify.com/v1/me/player/currently-playing', {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        const profileResponse = await axios.get('https://api.spotify.com/v1/me', {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });

        const profileUrl = profileResponse.data.external_urls.spotify;
        const displayName = profileResponse.data.display_name;

        if (trackResponse.status === 204 || !trackResponse.data || !trackResponse.data.item) {
            return { markdown: null, profileUrl, displayName };
        }

        const track = trackResponse.data.item;
        const artistLinks = track.artists.map(a => 
            `<a href="${a.external_urls.spotify}" target="_blank">${a.name}</a>`
        ).join(', ');
        const albumArt = track.album.images[0]?.url;

        const html = `
            <div class="track-container">
                <div class="album-art">
                    <img src="${albumArt}" alt="${track.album.name}">
                </div>
                <div class="track-info">
                    <div class="track-name">
                        <a href="${track.external_urls.spotify}" target="_blank">${track.name}</a>
                    </div>
                    <div class="label">Artist${track.artists.length > 1 ? 's' : ''}</div>
                    <div class="artist-info">
                        ${artistLinks}
                    </div>
                    <div class="label">Album</div>
                    <div class="album-info">
                        <a href="${track.album.external_urls.spotify}" target="_blank">${track.album.name}</a>
                    </div>
                </div>
            </div>
        `;

        return { markdown: html, profileUrl, displayName };

    } catch (error) {
        console.error('Error fetching now playing:', error.response ? error.response.data : error.message);
        return { 
            markdown: '<div class="not-playing"><h2>Error fetching current track</h2><p>Please try again later.</p></div>',
            profileUrl: null,
            displayName: null
        };
    }
}

/**
 * Uses the permanent refresh token to get a temporary access token.
 */
async function getAccessToken() {
    try {
        const response = await axios({
            method: 'post',
            url: 'https://accounts.spotify.com/api/token',
            data: querystring.stringify({
                grant_type: 'refresh_token',
                refresh_token: refreshToken,
            }),
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Authorization': 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64'),
            },
        });
        return response.data.access_token;
    } catch (error) {
        console.error('Error refreshing access token:', error.response ? error.response.data.error_description : error.message);
        process.exit(1);
    }
}


/**
 * Starts a temporary web server to handle the one-time Spotify authentication.
 */
async function startOneTimeAuth() {
    const app = express();

    const authUrl = 'https://accounts.spotify.com/authorize?' + querystring.stringify({
        response_type: 'code',
        client_id: clientId,
        scope: 'user-read-currently-playing',
        redirect_uri: redirectUri,
    });

    console.log('----------------------------------------------------------');
    console.log('>>> ONE-TIME SETUP REQUIRED');
    console.log('----------------------------------------------------------\n');
    console.log('STEP 1: Copy and paste this URL into your browser:\n');
    console.log(authUrl);
    console.log('\nSTEP 2: Log in to Spotify and click "Agree".');
    console.log('\n...waiting for you to complete authorization...');

    const server = app.listen(PORT);

    app.get('/callback', async (req, res) => {
        const code = req.query.code;
        if (!code) {
            return res.status(400).send('Error: Authorization code not found.');
        }

        try {
            const response = await axios({
                method: 'post',
                url: 'https://accounts.spotify.com/api/token',
                data: querystring.stringify({
                    grant_type: 'authorization_code',
                    code,
                    redirect_uri: redirectUri,
                }),
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Authorization': 'Basic ' + (Buffer.from(`${clientId}:${clientSecret}`).toString('base64'))
                }
            });

            const newRefreshToken = response.data.refresh_token;
            fs.appendFileSync('./.env', `\nSPOTIFY_REFRESH_TOKEN=${newRefreshToken}`);

            console.log('\n----------------------------------------------------------');
            console.log('✅ SUCCESS! Your token has been saved to the .env file.');
            console.log('----------------------------------------------------------');
            console.log('You can now run this script again (`node spotify.js`) to see your song.');

            res.send('<h1>Authorization successful!</h1><p>You can close this window. Check your terminal.</p>');
            server.close();
        } catch (error) {
            console.error('\nError getting refresh token:', error.response ? error.response.data : error.message);
            res.status(500).send('Error getting token. Check the terminal for details.');
            server.close();
        }
    });
}


main();