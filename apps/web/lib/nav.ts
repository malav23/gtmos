import type * as React from 'react'
import { Home, Target, Building2, Users, Radio, Crosshair, Send, Megaphone, ListOrdered, Inbox, KanbanSquare, CalendarCheck, CheckSquare, BarChart3, Bot, Settings, BookOpen } from 'lucide-react'
import { Linkedin } from '@/components/ui/icons'

export interface NavItem { label: string; href: string; icon: React.ComponentType<{ className?: string }>; badgeKey?: string }
export interface NavGroup { label?: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  { items: [{ label: 'Home', href: '/', icon: Home }] },
  { label: 'Target', items: [
    { label: 'Accounts', href: '/accounts', icon: Building2 },
    { label: 'Contacts', href: '/contacts', icon: Users },
    { label: 'Signals', href: '/signals', icon: Radio },
    { label: 'ICPs', href: '/icps', icon: Crosshair },
  ] },
  { label: 'Outreach', items: [
    { label: 'Campaigns', href: '/campaigns', icon: Megaphone },
    { label: 'Sequences', href: '/sequences', icon: ListOrdered },
    { label: 'LinkedIn Tasks', href: '/linkedin', icon: Linkedin, badgeKey: 'linkedinTasks' },
  ] },
  { items: [{ label: 'Inbox', href: '/inbox', icon: Inbox, badgeKey: 'inboxNew' }] },
  { label: 'CRM', items: [
    { label: 'Pipeline', href: '/pipeline', icon: KanbanSquare },
    { label: 'Meetings', href: '/meetings', icon: CalendarCheck },
    { label: 'Tasks', href: '/tasks', icon: CheckSquare },
  ] },
  { items: [
    { label: 'Analytics', href: '/analytics', icon: BarChart3 },
    { label: 'Agents', href: '/agents', icon: Bot },
    { label: 'Settings', href: '/settings', icon: Settings },
    { label: 'Docs', href: '/docs', icon: BookOpen },
  ] },
]
export const _icons = { Target, Send }
