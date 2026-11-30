export type SetIssueLevel = 'warning' | 'critical' | 'progress';

export function nextSetIssueLevel(current: SetIssueLevel | undefined): SetIssueLevel | undefined {
    if (current === undefined) {
        return 'warning';
    }
    if (current === 'warning') {
        return 'critical';
    }
    if (current === 'critical') {
        return 'progress';
    }
    return undefined;
}
