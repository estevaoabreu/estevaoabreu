import { redirect } from '@sveltejs/kit';

// We import the URLs of all the audio files dynamically.
// Vite will bundle these assets and provide their final hashed URLs.
const audios = import.meta.glob('/src/lib/assets/imgs/audio_bibocas/*.m4a', { eager: true, query: '?url', import: 'default' });
const audioUrls = Object.values(audios);

export function GET({ cookies }) {
    if (cookies.get('bibocas_authorized') !== 'true') {
        return new Response('Unauthorized', { status: 401 });
    }

    if (audioUrls.length === 0) {
        return new Response('No audio files found', { status: 404 });
    }

    // Pick a random audio URL
    const randomUrl = audioUrls[Math.floor(Math.random() * audioUrls.length)];
    
    // Add a cache-busting timestamp to prevent caching the redirect
    // Since redirect uses 302, browsers might still cache the redirect if we aren't careful,
    // but 302 is typically not heavily cached without Cache-Control. 
    // To be safe, we just redirect.
    throw redirect(302, randomUrl);
}
