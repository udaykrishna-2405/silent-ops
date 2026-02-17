'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { sendOrgCreatedEmail } from '@/lib/email'

export async function createOrganizationAction(formData: FormData) {
    const supabase = createClient()

    // 1. Validate User
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        return { error: 'Not authenticated' }
    }

    // 2. Parse Input
    const orgName = formData.get('orgName') as string
    const orgCode = (formData.get('orgCode') as string)?.toUpperCase()

    // 3. Validate Organization Code
    const codeRegex = /^[A-Z0-9]{6,12}$/
    if (!orgCode || !codeRegex.test(orgCode)) {
        return { error: 'Organization code must be 6-12 characters (A-Z, 0-9) only.' }
    }

    let shouldRedirect = false;

    try {
        // 4. Check for duplicate code (DB constraint handles this, but nice to check)
        const { data: existingOrg } = await supabase
            .from('organizations')
            .select('id')
            .eq('code', orgCode)
            .single()

        if (existingOrg) {
            return { error: 'This organization code is already in use. Please choose another one.' }
        }

        // 5. Create Organization
        const { data: org, error: orgError } = await supabase
            .from('organizations')
            .insert({
                name: orgName,
                code: orgCode,
                type: 'ORG', // Explicitly set type to ORG
            })
            .select()
            .single()

        if (orgError) throw orgError

        // 6. Add Member as Owner
        const { error: memberError } = await supabase
            .from('organization_members')
            .insert({
                organization_id: org.id,
                user_id: user.id,
                role: 'owner', // Elevated role for creator
            })

        if (memberError) throw memberError

        // 7. Send Confirmation Email
        if (user.email) {
            await sendOrgCreatedEmail(user.email, orgName, orgCode)
        }
        shouldRedirect = true;

    } catch (error: any) {
        console.error('Create Org Error:', error)
        return { error: error.message || 'Failed to create organization.' }
    }

    // 8. Return success instead of redirecting
    if (shouldRedirect) {
        return { success: true };
    }
}

export async function joinOrganizationAction(formData: FormData) {
    const supabase = createClient()

    // 1. Validate User
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        return { error: 'Not authenticated' }
    }

    // 2. Parse Input
    const orgCode = (formData.get('orgCode') as string)?.toUpperCase()

    if (!orgCode) {
        return { error: 'Please enter an organization code.' }
    }

    let shouldRedirect = false;

    try {
        // 3. Find Organization
        const { data: org, error: findError } = await supabase
            .from('organizations')
            .select('id, name')
            .eq('code', orgCode)
            .single()

        if (findError || !org) {
            return { error: 'Organization not found. Check the code and try again.' }
        }

        // 4. Check if already member
        const { data: existingMember } = await supabase
            .from('organization_members')
            .select('id')
            .eq('organization_id', org.id)
            .eq('user_id', user.id)
            .single()

        if (existingMember) {
            return { error: 'You are already a member of this organization.' }
        }

        // 5. Add Member
        const { error: joinError } = await supabase
            .from('organization_members')
            .insert({
                organization_id: org.id,
                user_id: user.id,
                role: 'member', // Default role for joiners
            })

        if (joinError) throw joinError
        shouldRedirect = true;

    } catch (error: any) {
        console.error('Join Org Error:', error)
        return { error: error.message || 'Failed to join organization.' }
    }

    // 6. Return success instead of redirecting
    if (shouldRedirect) {
        return { success: true };
    }
}

export async function createPersonalWorkspaceAction() {
    const supabase = createClient()

    // 1. Validate User
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
        return { error: 'Not authenticated' }
    }

    let shouldRedirect = false;

    try {
        // 2. Check if Personal Workspace already exists (optional, depends on if users can have multiple)
        // For now, let's assume they can just create one if they click the button.

        // Generate a unique code for personal workspace (internal use mostly)
        const personalCode = `PERSONAL-${user.id.substring(0, 8).toUpperCase()}`
        const personalName = `${user.email?.split('@')[0]}'s Workspace`

        // 3. Create Organization (Personal Type)
        const { data: org, error: orgError } = await supabase
            .from('organizations')
            .insert({
                name: personalName,
                code: personalCode,
                type: 'PERSONAL',
            })
            .select()
            .single()

        if (orgError) {
            // Handle constraint violation if needed, or retry with different code
            if (orgError.code === '23505') { // Unique violation
                const retryCode = `PERSONAL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
                const { data: retryOrg, error: retryError } = await supabase
                    .from('organizations')
                    .insert({
                        name: personalName,
                        code: retryCode,
                        type: 'PERSONAL',
                    })
                    .select()
                    .single()

                if (retryError) throw retryError

                // Continue with retryOrg...
                await supabase.from('organization_members').insert({
                    organization_id: retryOrg.id,
                    user_id: user.id,
                    role: 'owner',
                })
                shouldRedirect = true;
            } else {
                throw orgError
            }
        } else {
            // 4. Add Member as Owner
            const { error: memberError } = await supabase
                .from('organization_members')
                .insert({
                    organization_id: org.id,
                    user_id: user.id,
                    role: 'owner',
                })

            if (memberError) throw memberError
            shouldRedirect = true;
        }

    } catch (error: any) {
        console.error('Create Personal Workspace Error:', error)
        return { error: error.message || 'Failed to create personal workspace.' }
    }

    // 5. Return success instead of redirecting
    return { success: true };
}
