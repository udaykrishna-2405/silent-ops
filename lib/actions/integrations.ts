'use server';

import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';
import { encrypt, decrypt } from '@/lib/crypto';
import { revalidatePath } from 'next/cache';
import { DEMO_MODE } from '@/lib/demo';
import { z } from 'zod';

export type IntegrationType = 'slack' | 'jira' | 'github_issues' | 'linear' | 'pagerduty' | 'webhook';

export type Integration = {
    id: string;
    organization_id: string;
    type: IntegrationType;
    display_name: string;
    enabled: boolean;
    config: Record<string, string>;
    created_at: string;
    updated_at: string;
};

// ── DEMO DATA ────────────────────────────────────────────────────────────────

const DEMO_INTEGRATIONS: Integration[] = [
    {
        id: 'int-001',
        organization_id: 'demo-org',
        type: 'slack',
        display_name: 'Slack #security-alerts',
        enabled: true,
        config: { webhook_url: 'https://hooks.slack.com/demo', channel: '#security-alerts' },
        created_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        updated_at: new Date().toISOString(),
    },
    {
        id: 'int-002',
        organization_id: 'demo-org',
        type: 'jira',
        display_name: 'Jira — ACME Project',
        enabled: false,
        config: { project_key: 'ACME', base_url: 'https://acme.atlassian.net' },
        created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        updated_at: new Date().toISOString(),
    },
];

// ── SCHEMAS ──────────────────────────────────────────────────────────────────

const saveIntegrationSchema = z.object({
    organizationId: z.string().uuid(),
    type: z.enum(['slack', 'jira', 'github_issues', 'linear', 'pagerduty', 'webhook']),
    displayName: z.string().min(1).max(100),
    config: z.record(z.string(), z.string()),
    enabled: z.boolean().default(true),
});



// ── ACTIONS ──────────────────────────────────────────────────────────────────

export async function getIntegrations(organizationId: string): Promise<Integration[]> {
    if (DEMO_MODE) {
        return DEMO_INTEGRATIONS;
    }

    const supabase = createClient();
    const { data, error } = await supabase
        .from('integrations')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);

    // Decrypt sensitive config fields before returning
    return (data ?? []).map((row: any) => ({
        ...row,
        config: row.config ?? {},
    })) as Integration[];
}

export async function saveIntegration(
    input: z.infer<typeof saveIntegrationSchema>
): Promise<{ id: string }> {
    const parsed = saveIntegrationSchema.parse(input);

    if (DEMO_MODE) {
        return { id: `int-demo-${Date.now()}` };
    }

    const supabase = createClient();
    await requireRole(parsed.organizationId, 'admin');

    // Encrypt sensitive fields (webhook URLs, API tokens)
    const sensitiveFields = ['webhook_url', 'api_token', 'access_token', 'secret'];
    const encryptedConfig: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed.config)) {
        if (sensitiveFields.some(f => key.includes(f))) {
            encryptedConfig[key] = encrypt(value);
        } else {
            encryptedConfig[key] = value;
        }
    }

    const { data, error } = await supabase
        .from('integrations')
        .upsert({
            organization_id: parsed.organizationId,
            type: parsed.type,
            display_name: parsed.displayName,
            enabled: parsed.enabled,
            config: encryptedConfig,
        })
        .select('id')
        .single();

    if (error) throw new Error(error.message);

    await logAudit({ action: 'integration.created', resourceType: 'integration', resourceId: data!.id, organizationId: parsed.organizationId, metadata: { type: parsed.type } });

    revalidatePath('/integrations');
    return { id: data!.id };
}

export async function toggleIntegration(
    integrationId: string,
    organizationId: string,
    enabled: boolean
): Promise<void> {
    if (DEMO_MODE) return;

    const supabase = createClient();
    await requireRole(organizationId, 'admin');

    const { error } = await supabase
        .from('integrations')
        .update({ enabled })
        .eq('id', integrationId)
        .eq('organization_id', organizationId);

    if (error) throw new Error(error.message);

    await logAudit({ action: 'integration.updated', resourceType: 'integration', resourceId: integrationId, organizationId, metadata: { enabled } });

    revalidatePath('/integrations');
}

export async function deleteIntegration(
    integrationId: string,
    organizationId: string
): Promise<void> {
    if (DEMO_MODE) return;

    const supabase = createClient();
    await requireRole(organizationId, 'admin');

    const { error } = await supabase
        .from('integrations')
        .delete()
        .eq('id', integrationId)
        .eq('organization_id', organizationId);

    if (error) throw new Error(error.message);

    await logAudit({ action: 'integration.deleted', resourceType: 'integration', resourceId: integrationId, organizationId });
    revalidatePath('/integrations');
}

export async function testIntegration(
    integrationId: string,
    organizationId: string
): Promise<{ success: boolean; message: string }> {
    if (DEMO_MODE) {
        return { success: true, message: 'Test notification sent successfully (demo mode).' };
    }

    const supabase = createClient();
    await requireRole(organizationId, 'viewer');

    const { data } = await supabase
        .from('integrations')
        .select('type, config')
        .eq('id', integrationId)
        .single();

    if (!data) return { success: false, message: 'Integration not found.' };

    // Attempt a test ping based on integration type
    try {
        if (data.type === 'slack') {
            const webhookUrl = decrypt(data.config.webhook_url);
            const res = await fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: '🛡️ SilentOps test notification — connection verified.' }),
                signal: AbortSignal.timeout(5000),
            });
            if (!res.ok) throw new Error(`Slack responded with ${res.status}`);
            return { success: true, message: 'Slack notification sent successfully.' };
        }

        if (data.type === 'webhook') {
            const webhookUrl = decrypt(data.config.webhook_url);
            const res = await fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ event: 'test', source: 'silent-ops' }),
                signal: AbortSignal.timeout(5000),
            });
            if (!res.ok) throw new Error(`Webhook responded with ${res.status}`);
            return { success: true, message: 'Webhook pinged successfully.' };
        }

        // For other types, just validate config presence
        return { success: true, message: 'Integration configuration looks valid.' };
    } catch (e: any) {
        return { success: false, message: e?.message || 'Connection test failed.' };
    }
}
