'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { ActionState } from './organizations';
import { DEMO_MODE, demoUser, getDemoApiTests } from '@/lib/demo';

export async function createApiTest(prevState: ActionState, formData: FormData): Promise<ActionState> {
    if (DEMO_MODE) {
        revalidatePath('/api-testing');
        return { message: null };
    }

    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { message: 'Not authenticated' };

    const projectId = formData.get('projectId') as string;
    const name = formData.get('name') as string;
    const endpointUrl = formData.get('endpointUrl') as string;
    const method = formData.get('method') as string;

    const { error } = await supabase
        .from('api_tests')
        .insert({
            project_id: projectId,
            name,
            endpoint_url: endpointUrl,
            method: method || 'GET',
            status: 'pending',
            created_by: user.id,
        });

    if (error) return { message: error.message };

    revalidatePath('/api-testing');
    return { message: null };
}

export async function getApiTests() {
    if (DEMO_MODE) {
        return getDemoApiTests();
    }

    const supabase = createClient();
    const { data, error } = await supabase
        .from('api_tests')
        .select(`
             *,
             projects (name)
        `)
        .order('created_at', { ascending: false });

    if (error) return [];
    return data;
}
