'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { DEMO_MODE, demoUser } from '@/lib/demo'

export async function getOrganizationDetails() {
    const supabase = createClient()

    const { data: { user } } = await supabase.auth.getUser()
    const userId = user?.id ?? (DEMO_MODE ? demoUser.id : null)
    if (!userId) return { error: 'Not authenticated' }

    // Get user's organization (assuming single org for now or primary)
    // We need to find the org via organization_members
    const { data: member } = await supabase
        .from('organization_members')
        .select('organization_id, role')
        .eq('user_id', userId)
        .single()

    if (!member) return { error: 'No organization found' }

    const { data: org } = await supabase
        .from('organizations')
        .select('id, name, code, type')
        .eq('id', member.organization_id)
        .single()

    return { org, role: member.role }
}

export async function updateOrganizationCode(newCode: string) {
    const supabase = createClient()

    const { data: { user } } = await supabase.auth.getUser()
    const userId = user?.id ?? (DEMO_MODE ? demoUser.id : null)
    if (!userId) return { error: 'Not authenticated' }

    const { data: member } = await supabase
        .from('organization_members')
        .select('organization_id, role')
        .eq('user_id', userId)
        .single()

    if (!member || member.role !== 'owner') {
        return { error: 'Unauthorized. Only owners can change the access code.' }
    }

    const code = newCode.toUpperCase()
    const codeRegex = /^[A-Z0-9]{6,12}$/
    if (!codeRegex.test(code)) {
        return { error: 'Code must be 6-12 uppercase alphanumeric characters.' }
    }

    // Check uniqueness
    const { data: existing } = await supabase
        .from('organizations')
        .select('id')
        .eq('code', code)
        .neq('id', member.organization_id) // Exclude current org if they entered same code (though unlikely to update then)
        .single()

    if (existing) {
        return { error: 'Code already in use.' }
    }

    const { error } = await supabase
        .from('organizations')
        .update({ code: code })
        .eq('id', member.organization_id)

    if (error) return { error: error.message }

    revalidatePath('/settings')
    return { success: true }
}
