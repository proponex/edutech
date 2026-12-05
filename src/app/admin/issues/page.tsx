import React from 'react';
import { IssueManager } from '@/components/admin/IssueManager';

export const metadata = {
  title: 'Reported Issues — Edutech Admin',
  description: 'Review issues reported by users and inspect optional photo proof.',
};

export default function AdminIssuesPage() {
  return <IssueManager />;
}
