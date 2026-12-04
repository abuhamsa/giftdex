import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Old address of the setup page.
export const load: PageServerLoad = () => redirect(301, '/einrichten');
