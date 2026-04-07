import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Plug, Slack, Github, ExternalLink, Zap, CheckCircle2, AlertCircle } from 'lucide-react';

const INTEGRATIONS = [
    {
        id: 'slack', name: 'Slack', description: 'Post scan results and critical findings to a Slack channel.',
        icon: '💬', category: 'Notifications', status: 'available',
        docs: 'https://api.slack.com/messaging/webhooks',
    },
    {
        id: 'github', name: 'GitHub', description: 'PR comments, status checks, and issue creation from findings.',
        icon: '🐙', category: 'Code', status: 'available',
        docs: 'https://docs.github.com/en/apps',
    },
    {
        id: 'jira', name: 'Jira', description: 'Auto-create Jira tickets from critical and high findings.',
        icon: '🔵', category: 'Project Management', status: 'available',
        docs: 'https://developer.atlassian.com/cloud/jira/platform/rest/v3/',
    },
    {
        id: 'linear', name: 'Linear', description: 'Create Linear issues directly from security findings.',
        icon: '🟣', category: 'Project Management', status: 'available',
        docs: 'https://developers.linear.app/',
    },
    {
        id: 'pagerduty', name: 'PagerDuty', description: 'Trigger PagerDuty incidents for critical vulnerabilities.',
        icon: '🟢', category: 'Incident Management', status: 'enterprise',
        docs: 'https://developer.pagerduty.com/',
    },
    {
        id: 'msteams', name: 'Microsoft Teams', description: 'Send scan notifications to a Teams webhook channel.',
        icon: '🔷', category: 'Notifications', status: 'available',
        docs: 'https://learn.microsoft.com/en-us/microsoftteams/platform/webhooks-and-connectors/',
    },
    {
        id: 'webhook', name: 'Custom Webhook', description: 'POST scan events to any URL you control.',
        icon: '🔗', category: 'Custom', status: 'available',
        docs: '',
    },
];

export default function IntegrationsPage() {
    return (
        <div className="space-y-8 animate-fade-in">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Integrations</h2>
                <p className="text-muted-foreground mt-1">
                    Connect SilentOps with your existing developer toolchain.
                </p>
            </div>

            {/* Category groups */}
            {['Notifications', 'Code', 'Project Management', 'Incident Management', 'Custom'].map(category => {
                const items = INTEGRATIONS.filter(i => i.category === category);
                if (!items.length) return null;
                return (
                    <div key={category}>
                        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-widest mb-4">{category}</h3>
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {items.map(integration => (
                                <Card key={integration.id} className="glass-card border-border/50 hover:border-primary/30 transition-colors group">
                                    <CardHeader className="pb-3">
                                        <div className="flex items-center justify-between">
                                            <span className="text-2xl">{integration.icon}</span>
                                            <Badge
                                                variant="outline"
                                                className={integration.status === 'enterprise'
                                                    ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20 text-xs'
                                                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 text-xs'
                                                }
                                            >
                                                {integration.status === 'enterprise' ? '🔒 Enterprise' : 'Available'}
                                            </Badge>
                                        </div>
                                        <CardTitle className="text-base mt-2">{integration.name}</CardTitle>
                                        <CardDescription className="text-xs leading-relaxed">
                                            {integration.description}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="pt-0">
                                        <div className="flex gap-2">
                                            <Button
                                                size="sm"
                                                className="flex-1 glow-sm"
                                                disabled={integration.status === 'enterprise'}
                                            >
                                                <Plug className="h-3.5 w-3.5 mr-1.5" />
                                                Configure
                                            </Button>
                                            {integration.docs && (
                                                <Button variant="ghost" size="sm" asChild>
                                                    <a href={integration.docs} target="_blank" rel="noopener noreferrer">
                                                        <ExternalLink className="h-4 w-4" />
                                                    </a>
                                                </Button>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
