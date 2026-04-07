import { getFindingById, getFindingComments } from '@/lib/actions/findings';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
    ArrowLeft, ShieldAlert, FileCode, Link2, Wrench, Hash,
    AlertCircle, CheckCircle2, User, MessageSquare, Clock
} from 'lucide-react';
import FindingTriagePanel from './triage-panel';
import AddCommentForm from './add-comment-form';

const SEVERITY_CONFIG = {
    critical: { badge: 'bg-red-500/10 text-red-400 border-red-500/20', icon: 'text-red-500' },
    high: { badge: 'bg-orange-500/10 text-orange-400 border-orange-500/20', icon: 'text-orange-500' },
    medium: { badge: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20', icon: 'text-yellow-500' },
    low: { badge: 'bg-blue-500/10 text-blue-400 border-blue-500/20', icon: 'text-blue-500' },
    info: { badge: 'bg-muted text-muted-foreground', icon: 'text-muted-foreground' },
};

export default async function FindingDetailPage({ params }: { params: { id: string } }) {
    const finding = await getFindingById(params.id);
    if (!finding) notFound();

    const comments = await getFindingComments(params.id);
    const config = SEVERITY_CONFIG[finding.severity as keyof typeof SEVERITY_CONFIG] ?? SEVERITY_CONFIG.info;

    return (
        <div className="space-y-6 animate-fade-in max-w-5xl">
            {/* Header */}
            <div className="flex items-start gap-4">
                <Button variant="ghost" size="sm" asChild>
                    <Link href="/findings"><ArrowLeft className="h-4 w-4 mr-1" />Back</Link>
                </Button>
            </div>

            <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className={`capitalize text-sm px-3 py-1 ${config.badge}`}>
                            <ShieldAlert className="h-3.5 w-3.5 mr-1" />
                            {finding.severity}
                        </Badge>
                        <Badge variant="outline" className="capitalize text-xs">{finding.category}</Badge>
                        <Badge variant="outline" className={`capitalize text-xs ${finding.status === 'resolved' ? 'bg-emerald-500/10 text-emerald-400' : ''}`}>
                            {finding.status?.replace('_', ' ')}
                        </Badge>
                        {finding.cve_id && (
                            <Badge variant="outline" className="text-xs font-mono">{finding.cve_id}</Badge>
                        )}
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight">{finding.title}</h1>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Content */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Description */}
                    {finding.description && (
                        <Card className="glass-card border-border/50">
                            <CardHeader><CardTitle className="text-base flex items-center gap-2"><AlertCircle className="h-4 w-4 text-primary" />Description</CardTitle></CardHeader>
                            <CardContent><p className="text-sm text-muted-foreground leading-relaxed">{finding.description}</p></CardContent>
                        </Card>
                    )}

                    {/* Code Location */}
                    {finding.file_path && (
                        <Card className="glass-card border-border/50">
                            <CardHeader><CardTitle className="text-base flex items-center gap-2"><FileCode className="h-4 w-4 text-primary" />Location</CardTitle></CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <code className="text-xs font-mono text-primary bg-primary/5 px-2 py-1 rounded">
                                        {finding.file_path}{finding.line_start ? `:${finding.line_start}` : ''}
                                        {finding.line_end && finding.line_end !== finding.line_start ? `-${finding.line_end}` : ''}
                                    </code>
                                </div>
                                {finding.code_snippet && (
                                    <pre className="text-xs font-mono bg-muted/50 border border-border/50 rounded-lg p-4 overflow-x-auto whitespace-pre-wrap text-foreground/80">
                                        {finding.code_snippet}
                                    </pre>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {/* URL/DAST finding */}
                    {finding.url && (
                        <Card className="glass-card border-border/50">
                            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Link2 className="h-4 w-4 text-primary" />Endpoint</CardTitle></CardHeader>
                            <CardContent>
                                <code className="text-xs font-mono text-primary">
                                    {finding.http_method && <span className="text-muted-foreground mr-2">{finding.http_method}</span>}
                                    {finding.url}
                                    {finding.parameter && <span className="text-muted-foreground ml-2">?{finding.parameter}</span>}
                                </code>
                            </CardContent>
                        </Card>
                    )}

                    {/* Remediation */}
                    {finding.remediation && (
                        <Card className="glass-card border-border/50 border-emerald-500/10">
                            <CardHeader><CardTitle className="text-base flex items-center gap-2 text-emerald-400"><Wrench className="h-4 w-4" />Remediation</CardTitle></CardHeader>
                            <CardContent><p className="text-sm text-muted-foreground leading-relaxed">{finding.remediation}</p></CardContent>
                        </Card>
                    )}

                    {/* References */}
                    {finding.references && finding.references.length > 0 && (
                        <Card className="glass-card border-border/50">
                            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Hash className="h-4 w-4 text-primary" />References</CardTitle></CardHeader>
                            <CardContent>
                                <ul className="space-y-1">
                                    {finding.references.map((ref, i) => (
                                        <li key={i}>
                                            <a href={ref} target="_blank" rel="noopener noreferrer"
                                                className="text-xs text-primary hover:underline font-mono break-all">{ref}</a>
                                        </li>
                                    ))}
                                </ul>
                            </CardContent>
                        </Card>
                    )}

                    {/* Comments */}
                    <Card className="glass-card border-border/50">
                        <CardHeader>
                            <CardTitle className="text-base flex items-center gap-2">
                                <MessageSquare className="h-4 w-4 text-primary" />
                                Comments ({comments.length})
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {comments.map((comment: any) => (
                                <div key={comment.id} className="flex gap-3">
                                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                        <User className="h-4 w-4 text-primary" />
                                    </div>
                                    <div className="flex-1 bg-muted/30 rounded-lg p-3">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xs font-medium">Team Member</span>
                                            <span className="text-xs text-muted-foreground">
                                                <Clock className="h-3 w-3 inline mr-1" />
                                                {new Date(comment.created_at).toLocaleString()}
                                            </span>
                                        </div>
                                        <p className="text-sm text-muted-foreground">{comment.body}</p>
                                    </div>
                                </div>
                            ))}
                            <AddCommentForm findingId={params.id} />
                        </CardContent>
                    </Card>
                </div>

                {/* Right Panel */}
                <div className="space-y-6">
                    <FindingTriagePanel finding={finding} />

                    {/* Metadata */}
                    <Card className="glass-card border-border/50">
                        <CardHeader><CardTitle className="text-sm">Details</CardTitle></CardHeader>
                        <CardContent className="space-y-3">
                            {finding.cwe_ids && finding.cwe_ids.length > 0 && (
                                <div>
                                    <p className="text-xs text-muted-foreground mb-1">CWE</p>
                                    <div className="flex gap-1 flex-wrap">
                                        {finding.cwe_ids.map(cwe => (
                                            <Badge key={cwe} variant="outline" className="text-xs font-mono">{cwe}</Badge>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {finding.cvss_score && (
                                <div>
                                    <p className="text-xs text-muted-foreground mb-1">CVSS Score</p>
                                    <span className="text-sm font-bold">{finding.cvss_score}</span>
                                </div>
                            )}
                            <div>
                                <p className="text-xs text-muted-foreground mb-1">First detected</p>
                                <span className="text-xs">{new Date(finding.created_at).toLocaleDateString()}</span>
                            </div>
                            {finding.occurrence_count > 1 && (
                                <div>
                                    <p className="text-xs text-muted-foreground mb-1">Occurrences</p>
                                    <span className="text-xs">{finding.occurrence_count} scans</span>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
