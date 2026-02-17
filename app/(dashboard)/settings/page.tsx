'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Trash2, Plus, ShieldAlert, Copy, RefreshCw, Loader2, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { getOrganizationDetails, updateOrganizationCode } from '@/app/actions/settings';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { toast } from "sonner" // Assuming sonner is installed, otherwise use simple alert or existing toast

export default function SettingsPage() {
    // Rules State
    const [rules, setRules] = useState<any[]>([]);
    const [newRule, setNewRule] = useState({ name: '', regex: '', severity: 'Medium', description: '' });

    // Org State
    const [org, setOrg] = useState<any>(null);
    const [role, setRole] = useState<string>('');
    const [loadingOrg, setLoadingOrg] = useState(true);
    const [newCode, setNewCode] = useState('');
    const [updatingCode, setUpdatingCode] = useState(false);
    const [copied, setCopied] = useState(false);
    const [codeError, setCodeError] = useState<string | null>(null);

    useEffect(() => {
        loadRules();
        loadOrgDetails();
    }, []);

    const loadRules = async () => {
        // @ts-ignore
        if (window.electronAPI) {
            // @ts-ignore
            const loaded = await window.electronAPI.getSastRules();
            setRules(loaded || []);
        }
    };

    const loadOrgDetails = async () => {
        setLoadingOrg(true);
        try {
            const data = await getOrganizationDetails();
            if (data && !data.error) {
                setOrg(data.org);
                setRole(data.role);
            }
        } catch (e) {
            console.error(e);
        }
        setLoadingOrg(false);
    };

    const handleAddRule = async () => {
        if (!newRule.name || !newRule.regex) return;
        // @ts-ignore
        if (window.electronAPI) {
            // @ts-ignore
            await window.electronAPI.saveSastRule(newRule);
            setNewRule({ name: '', regex: '', severity: 'Medium', description: '' });
            loadRules();
        }
    };

    const handleDeleteRule = async (id: string) => {
        // @ts-ignore
        if (window.electronAPI) {
            // @ts-ignore
            await window.electronAPI.deleteSastRule(id);
            loadRules();
        }
    };

    const handleCopyCode = () => {
        if (org?.code) {
            navigator.clipboard.writeText(org.code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleUpdateCode = async () => {
        if (!newCode) return;
        setUpdatingCode(true);
        setCodeError(null);

        try {
            const result = await updateOrganizationCode(newCode) as any;
            if (result.error) {
                setCodeError(result.error);
            } else {
                // Success
                setNewCode('');
                loadOrgDetails(); // Refresh
                // Close dialog logic can be tricky with raw Radix, 
                // but usually controlled via state or implicit re-render.
                // Assuming simple success alert for now if no toast lib
                alert('Organization code updated successfully!');
            }
        } catch (e) {
            setCodeError('Failed to update code.');
        }
        setUpdatingCode(false);
    };

    return (
        <div className="space-y-8 animate-fade-in max-w-5xl mx-auto py-8">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Settings</h2>
                <p className="text-muted-foreground">
                    Manage your account, organization, and security preferences.
                </p>
            </div>

            <Tabs defaultValue="org" className="space-y-6">
                <TabsList>
                    <TabsTrigger value="org">Organization</TabsTrigger>
                    <TabsTrigger value="profile">Profile</TabsTrigger>
                    <TabsTrigger value="security">Security Rules</TabsTrigger>
                </TabsList>

                <TabsContent value="org" className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Organization Details</CardTitle>
                            <CardDescription>Manage your team settings and access.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            {loadingOrg ? (
                                <div className="flex items-center justify-center p-8">
                                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                            ) : org ? (
                                <>
                                    <div className="grid gap-2">
                                        <Label>Organization Name</Label>
                                        <Input value={org.name} disabled className="bg-muted/50" />
                                    </div>

                                    <div className="grid gap-2">
                                        <Label>Organization Type</Label>
                                        <div className="flex items-center gap-2">
                                            <Badge variant="outline">{org.type}</Badge>
                                            <span className="text-sm text-muted-foreground">
                                                {role === 'owner' ? '(Owner)' : '(Member)'}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Access Code Section - Owner Only */}
                                    {role === 'owner' && org.type === 'ORG' && (
                                        <div className="p-4 rounded-lg border bg-card/50 space-y-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h3 className="font-semibold text-sm">Access Code</h3>
                                                    <p className="text-xs text-muted-foreground">
                                                        Share this code with team members to let them join.
                                                    </p>
                                                </div>
                                                <Dialog>
                                                    <DialogTrigger asChild>
                                                        <Button variant="outline" size="sm">
                                                            <RefreshCw className="h-4 w-4 mr-2" />
                                                            Change Code
                                                        </Button>
                                                    </DialogTrigger>
                                                    <DialogContent>
                                                        <DialogHeader>
                                                            <DialogTitle>Change Access Code</DialogTitle>
                                                            <DialogDescription>
                                                                Changing this will invalidate the old code immediately.
                                                                Existing members will not be affected.
                                                            </DialogDescription>
                                                        </DialogHeader>
                                                        <div className="space-y-4 py-4">
                                                            <div className="space-y-2">
                                                                <Label>New Code</Label>
                                                                <Input
                                                                    placeholder="NEWCODE123"
                                                                    className="font-mono uppercase"
                                                                    value={newCode}
                                                                    onChange={(e) => {
                                                                        setNewCode(e.target.value.toUpperCase());
                                                                        setCodeError(null);
                                                                    }}
                                                                />
                                                                <p className="text-xs text-muted-foreground">6-12 uppercase alphanumeric characters.</p>
                                                            </div>
                                                            {codeError && (
                                                                <p className="text-sm text-destructive">{codeError}</p>
                                                            )}
                                                        </div>
                                                        <DialogFooter>
                                                            <Button onClick={handleUpdateCode} disabled={!newCode || updatingCode}>
                                                                {updatingCode ? 'Updating...' : 'Save New Code'}
                                                            </Button>
                                                        </DialogFooter>
                                                    </DialogContent>
                                                </Dialog>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <div className="relative flex-1">
                                                    <Input
                                                        value={org.code}
                                                        readOnly
                                                        className="font-mono text-lg tracking-widest bg-muted text-center pr-10"
                                                    />
                                                </div>
                                                <Button size="icon" variant="outline" onClick={handleCopyCode}>
                                                    {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Read-only view for members */}
                                    {role !== 'owner' && org.type === 'ORG' && (
                                        <div className="p-4 rounded-lg border bg-muted/20">
                                            <p className="text-sm text-muted-foreground">
                                                Only the organization owner can manage the access code.
                                            </p>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="text-center p-8 text-muted-foreground">
                                    Failed to load organization details.
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="profile" className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Profile</CardTitle>
                            <CardDescription>Update your personal information.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-2">
                                <Label>Full Name</Label>
                                <Input placeholder="John Doe" />
                            </div>
                            <div className="grid gap-2">
                                <Label>Email</Label>
                                <Input placeholder="john@example.com" disabled />
                            </div>
                            <Button>Save Changes</Button>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="security" className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>SAST Configuration</CardTitle>
                            <CardDescription>Define custom Regex patterns for the Static Analysis engine.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex gap-4 items-end border-b pb-6">
                                <div className="grid gap-2 flex-1">
                                    <Label>Rule Name</Label>
                                    <Input
                                        placeholder="e.g. My Company Token"
                                        value={newRule.name}
                                        onChange={e => setNewRule({ ...newRule, name: e.target.value })}
                                    />
                                </div>
                                <div className="grid gap-2 flex-1">
                                    <Label>Regex Pattern</Label>
                                    <Input
                                        placeholder="e.g. ACME-[0-9]{6}"
                                        value={newRule.regex}
                                        onChange={e => setNewRule({ ...newRule, regex: e.target.value })}
                                        className="font-mono"
                                    />
                                </div>
                                <div className="grid gap-2 w-[150px]">
                                    <Label>Severity</Label>
                                    <Select
                                        value={newRule.severity}
                                        onValueChange={v => setNewRule({ ...newRule, severity: v })}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Critical">Critical</SelectItem>
                                            <SelectItem value="High">High</SelectItem>
                                            <SelectItem value="Medium">Medium</SelectItem>
                                            <SelectItem value="Low">Low</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <Button onClick={handleAddRule} disabled={!newRule.name || !newRule.regex}>
                                    <Plus className="mr-2 h-4 w-4" /> Add Rule
                                </Button>
                            </div>

                            <div className="space-y-4">
                                {rules.map(rule => (
                                    <div key={rule.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                                        <div className="flex items-center gap-4">
                                            <ShieldAlert className={`h-5 w-5 ${rule.severity === 'Critical' ? 'text-destructive' :
                                                rule.severity === 'High' ? 'text-orange-500' :
                                                    'text-yellow-500'
                                                }`} />
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <p className="font-semibold">{rule.name}</p>
                                                    <Badge variant="outline" className="text-xs">{rule.severity}</Badge>
                                                </div>
                                                <p className="text-xs font-mono text-muted-foreground mt-1 bg-muted px-2 py-0.5 rounded w-fit">
                                                    {rule.regex}
                                                </p>
                                            </div>
                                        </div>
                                        <Button variant="ghost" size="icon" onClick={() => handleDeleteRule(rule.id)}>
                                            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
