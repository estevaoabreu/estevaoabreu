import { env } from '$env/dynamic/private';
import { fail } from '@sveltejs/kit';

export function load({ cookies }) {
    const authorized = cookies.get('bibocas_authorized') === 'true';
    return { authorized };
}

export const actions = {
    default: async ({ request, cookies }) => {
        const data = await request.formData();
        const password = data.get('password');
        
        if (password === env.BIBOCAS_PASSWORD) {
            // Set cookie to remember authorization for 24 hours
            cookies.set('bibocas_authorized', 'true', { path: '/', maxAge: 60 * 60 * 24 });
            return { success: true };
        }
        
        return fail(401, { incorrect: true });
    }
};
