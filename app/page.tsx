'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip'
import {
  MdEmail,
  MdCalendarToday,
  MdChat,
  MdPeople,
  MdSend,
  MdCheckCircle,
  MdError,
  MdAccessTime,
  MdAttachMoney,
  MdTag,
  MdPerson,
  MdGroup,
  MdInfo,
} from 'react-icons/md'

// --- Types ---

interface EmailItem {
  sender?: string
  subject?: string
  snippet?: string
  date?: string
  thread_id?: string
}

interface CalendarEvent {
  title?: string
  start_time?: string
  end_time?: string
  attendees?: string
  event_id?: string
}

interface SlackMessage {
  sender?: string
  content?: string
  channel?: string
  timestamp?: string
}

interface SlackChannel {
  name?: string
  id?: string
  member_count?: string
}

interface CRMContact {
  name?: string
  email?: string
  company?: string
  role?: string
  contact_id?: string
}

interface CRMDeal {
  deal_name?: string
  amount?: string
  stage?: string
  deal_id?: string
}

interface AgentData {
  message?: string
  action_performed?: string
  confirmation?: string
  emails?: EmailItem[]
  events?: CalendarEvent[]
  messages?: SlackMessage[]
  channels?: SlackChannel[]
  contacts?: CRMContact[]
  deals?: CRMDeal[]
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  text: string
  data?: AgentData | null
  error?: string
  timestamp: string
}

type TabKey = 'email' | 'calendar' | 'slack' | 'crm'

// --- Constants ---

const AGENT_IDS: Record<TabKey, string> = {
  email: '699c15815fe612bb54ad1bc4',
  calendar: '699c15827e4724d07b489b24',
  slack: '699c158359f31c464256c841',
  crm: '699c15837e4724d07b489b29',
}

const TAB_CONFIG: Record<TabKey, { label: string; icon: React.ReactNode; placeholder: string; quickActions: string[]; welcome: string }> = {
  email: {
    label: 'Email',
    icon: <MdEmail className="w-5 h-5" />,
    placeholder: 'Ask about your emails...',
    quickActions: ['Show latest emails', 'Search contacts'],
    welcome: "Welcome! Try asking: 'Show my latest emails' or 'Send an email to...'",
  },
  calendar: {
    label: 'Calendar',
    icon: <MdCalendarToday className="w-5 h-5" />,
    placeholder: 'Manage your calendar...',
    quickActions: ['Check my schedule today', 'Find free slots'],
    welcome: "Welcome! Try asking: 'What's on my schedule today?' or 'Schedule a meeting...'",
  },
  slack: {
    label: 'Slack',
    icon: <MdChat className="w-5 h-5" />,
    placeholder: 'Chat with your Slack workspace...',
    quickActions: ['List channels', 'Recent messages'],
    welcome: "Welcome! Try asking: 'List my channels' or 'Send a message to #general'",
  },
  crm: {
    label: 'CRM',
    icon: <MdPeople className="w-5 h-5" />,
    placeholder: 'Manage your CRM contacts...',
    quickActions: ['Create a contact', 'Search contacts'],
    welcome: "Welcome! Try asking: 'Create a contact' or 'Look up contact details'",
  },
}

const AGENT_INFO = [
  { id: AGENT_IDS.email, name: 'Email Agent', purpose: 'Read, send, and manage emails' },
  { id: AGENT_IDS.calendar, name: 'Calendar Agent', purpose: 'Schedule and manage calendar events' },
  { id: AGENT_IDS.slack, name: 'Slack Agent', purpose: 'Send messages and manage Slack channels' },
  { id: AGENT_IDS.crm, name: 'CRM Agent', purpose: 'Manage contacts and deals' },
]

// --- Sample Data ---

const SAMPLE_DATA: Record<TabKey, ChatMessage[]> = {
  email: [
    { id: 's-e-1', role: 'user', text: 'Show my latest emails', timestamp: '10:00 AM', data: null },
    {
      id: 's-e-2', role: 'agent', text: '', timestamp: '10:01 AM',
      data: {
        message: 'Here are your latest emails:',
        action_performed: 'fetch_emails',
        emails: [
          { sender: 'Alice Johnson', subject: 'Q4 Budget Review', snippet: 'Hi, please find the updated Q4 budget projections attached...', date: '2026-02-23 09:45', thread_id: 'th_001' },
          { sender: 'Bob Smith', subject: 'Team Standup Notes', snippet: 'Summary from today\'s standup: Sprint velocity is up 12%...', date: '2026-02-23 08:30', thread_id: 'th_002' },
          { sender: 'Carol Davis', subject: 'Client Proposal Draft', snippet: 'I\'ve prepared the initial draft for the Acme Corp proposal...', date: '2026-02-22 16:15', thread_id: 'th_003' },
        ],
        confirmation: '3 emails retrieved successfully.',
      },
    },
  ],
  calendar: [
    { id: 's-c-1', role: 'user', text: 'Check my schedule today', timestamp: '10:00 AM', data: null },
    {
      id: 's-c-2', role: 'agent', text: '', timestamp: '10:01 AM',
      data: {
        message: "Here's your schedule for today:",
        action_performed: 'fetch_events',
        events: [
          { title: 'Morning Standup', start_time: '09:00 AM', end_time: '09:30 AM', attendees: 'Team Alpha', event_id: 'ev_001' },
          { title: 'Design Review', start_time: '11:00 AM', end_time: '12:00 PM', attendees: 'Sarah, Mike, Lisa', event_id: 'ev_002' },
          { title: '1:1 with Manager', start_time: '02:00 PM', end_time: '02:30 PM', attendees: 'David Chen', event_id: 'ev_003' },
        ],
        confirmation: '3 events found for today.',
      },
    },
  ],
  slack: [
    { id: 's-s-1', role: 'user', text: 'List my channels', timestamp: '10:00 AM', data: null },
    {
      id: 's-s-2', role: 'agent', text: '', timestamp: '10:01 AM',
      data: {
        message: 'Here are your Slack channels:',
        action_performed: 'list_channels',
        channels: [
          { name: 'general', id: 'C001', member_count: '42' },
          { name: 'engineering', id: 'C002', member_count: '18' },
          { name: 'design', id: 'C003', member_count: '12' },
          { name: 'random', id: 'C004', member_count: '38' },
        ],
        messages: [
          { sender: 'Jake Turner', content: 'Deployed v2.5 to staging. Please test!', channel: '#engineering', timestamp: '09:55 AM' },
          { sender: 'Nina Patel', content: 'New mockups for the dashboard are ready for review', channel: '#design', timestamp: '09:42 AM' },
        ],
        confirmation: '4 channels and 2 recent messages retrieved.',
      },
    },
  ],
  crm: [
    { id: 's-r-1', role: 'user', text: 'Show recent contacts and deals', timestamp: '10:00 AM', data: null },
    {
      id: 's-r-2', role: 'agent', text: '', timestamp: '10:01 AM',
      data: {
        message: 'Here are your recent contacts and deals:',
        action_performed: 'fetch_contacts_deals',
        contacts: [
          { name: 'Emily Watson', email: 'emily@acmecorp.com', company: 'Acme Corp', role: 'VP of Engineering', contact_id: 'ct_001' },
          { name: 'James Lee', email: 'james@globex.io', company: 'Globex Inc', role: 'CTO', contact_id: 'ct_002' },
          { name: 'Maria Garcia', email: 'maria@initech.com', company: 'Initech', role: 'Product Manager', contact_id: 'ct_003' },
        ],
        deals: [
          { deal_name: 'Acme Corp Enterprise', amount: '$125,000', stage: 'Negotiation', deal_id: 'dl_001' },
          { deal_name: 'Globex Platform License', amount: '$45,000', stage: 'Proposal', deal_id: 'dl_002' },
          { deal_name: 'Initech Onboarding', amount: '$18,500', stage: 'Closed Won', deal_id: 'dl_003' },
        ],
        confirmation: '3 contacts and 3 deals retrieved.',
      },
    },
  ],
}

// --- Helpers ---

function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

function parseAgentResponse(result: any): AgentData | null {
  if (!result || !result.success) return null

  const response = result.response
  if (!response) return null

  let data = response.result

  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      return { message: data, action_performed: 'none' }
    }
  }

  if (data?.response && typeof data.response === 'object') {
    data = data.response
  }
  if (data?.result && typeof data.result === 'object' && data.result.message) {
    data = data.result
  }

  return data as AgentData | null
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-2 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-2 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-3 mb-1">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// --- Sub-components (defined inline, no export) ---

function EmailCard({ email }: { email: EmailItem }) {
  return (
    <div className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-xl shadow-md p-3 mb-2">
      <div className="flex items-start gap-2">
        <div className="mt-0.5 text-primary/70">
          <MdEmail className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm text-foreground truncate">{email?.sender ?? 'Unknown'}</span>
            <span className="text-xs text-muted-foreground whitespace-nowrap">{email?.date ?? ''}</span>
          </div>
          <p className="text-sm font-medium text-foreground/90 mt-0.5 truncate">{email?.subject ?? 'No subject'}</p>
          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{email?.snippet ?? ''}</p>
        </div>
      </div>
    </div>
  )
}

function CalendarEventCard({ event }: { event: CalendarEvent }) {
  return (
    <div className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-xl shadow-md p-3 mb-2">
      <div className="flex items-start gap-2">
        <div className="mt-0.5 text-primary/70">
          <MdCalendarToday className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-foreground">{event?.title ?? 'Untitled Event'}</p>
          <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
            <MdAccessTime className="w-3 h-3" />
            <span>{event?.start_time ?? ''}{event?.end_time ? ` - ${event.end_time}` : ''}</span>
          </div>
          {event?.attendees && (
            <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
              <MdGroup className="w-3 h-3" />
              <span>{event.attendees}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function SlackMessageCard({ msg }: { msg: SlackMessage }) {
  return (
    <div className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-xl shadow-md p-3 mb-2">
      <div className="flex items-start gap-2">
        <div className="mt-0.5 text-primary/70">
          <MdChat className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm text-foreground">{msg?.sender ?? 'Unknown'}</span>
            <span className="text-xs text-muted-foreground whitespace-nowrap">{msg?.timestamp ?? ''}</span>
          </div>
          <p className="text-sm text-foreground/90 mt-0.5">{msg?.content ?? ''}</p>
          {msg?.channel && (
            <Badge variant="secondary" className="mt-1 text-xs">{msg.channel}</Badge>
          )}
        </div>
      </div>
    </div>
  )
}

function SlackChannelCard({ channel }: { channel: SlackChannel }) {
  return (
    <div className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-xl shadow-md p-3 mb-2">
      <div className="flex items-center gap-2">
        <div className="text-primary/70">
          <MdTag className="w-4 h-4" />
        </div>
        <span className="font-semibold text-sm text-foreground">#{channel?.name ?? 'unknown'}</span>
        <span className="text-xs text-muted-foreground ml-auto">{channel?.member_count ?? '0'} members</span>
      </div>
    </div>
  )
}

function CRMContactCard({ contact }: { contact: CRMContact }) {
  return (
    <div className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-xl shadow-md p-3 mb-2">
      <div className="flex items-start gap-2">
        <div className="mt-0.5 text-primary/70">
          <MdPerson className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-foreground">{contact?.name ?? 'Unknown'}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{contact?.email ?? ''}</p>
          <div className="flex items-center gap-2 mt-1">
            {contact?.company && <Badge variant="secondary" className="text-xs">{contact.company}</Badge>}
            {contact?.role && <span className="text-xs text-muted-foreground">{contact.role}</span>}
          </div>
        </div>
      </div>
    </div>
  )
}

function CRMDealCard({ deal }: { deal: CRMDeal }) {
  const stageColor = (stage?: string) => {
    const s = (stage ?? '').toLowerCase()
    if (s.includes('won') || s.includes('closed won')) return 'bg-green-100 text-green-800 border-green-200'
    if (s.includes('lost') || s.includes('closed lost')) return 'bg-red-100 text-red-800 border-red-200'
    if (s.includes('negotiation')) return 'bg-amber-100 text-amber-800 border-amber-200'
    if (s.includes('proposal')) return 'bg-blue-100 text-blue-800 border-blue-200'
    return 'bg-gray-100 text-gray-800 border-gray-200'
  }

  return (
    <div className="bg-white/75 backdrop-blur-[16px] border border-white/[0.18] rounded-xl shadow-md p-3 mb-2">
      <div className="flex items-start gap-2">
        <div className="mt-0.5 text-primary/70">
          <MdAttachMoney className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-foreground">{deal?.deal_name ?? 'Untitled Deal'}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-sm font-medium text-foreground">{deal?.amount ?? '$0'}</span>
            {deal?.stage && (
              <span className={`text-xs px-2 py-0.5 rounded-full border ${stageColor(deal.stage)}`}>{deal.stage}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-4 py-3">
      <div className="flex gap-1">
        <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
      <span className="text-xs text-muted-foreground ml-2">Agent is thinking...</span>
    </div>
  )
}

function AgentResponseContent({ data }: { data: AgentData }) {
  return (
    <div className="space-y-2">
      {data?.message && (
        <div className="mb-2">{renderMarkdown(data.message)}</div>
      )}

      {data?.action_performed && data.action_performed !== 'none' && (
        <div className="flex items-center gap-1 mb-2">
          <MdCheckCircle className="w-3.5 h-3.5 text-green-600" />
          <span className="text-xs text-green-700 font-medium">Action: {data.action_performed}</span>
        </div>
      )}

      {Array.isArray(data?.emails) && data.emails.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Emails</p>
          {data.emails.map((email, i) => <EmailCard key={email?.thread_id ?? i} email={email} />)}
        </div>
      )}

      {Array.isArray(data?.events) && data.events.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Events</p>
          {data.events.map((event, i) => <CalendarEventCard key={event?.event_id ?? i} event={event} />)}
        </div>
      )}

      {Array.isArray(data?.channels) && data.channels.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Channels</p>
          {data.channels.map((ch, i) => <SlackChannelCard key={ch?.id ?? i} channel={ch} />)}
        </div>
      )}

      {Array.isArray(data?.messages) && data.messages.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Messages</p>
          {data.messages.map((msg, i) => <SlackMessageCard key={`${msg?.timestamp ?? ''}-${i}`} msg={msg} />)}
        </div>
      )}

      {Array.isArray(data?.contacts) && data.contacts.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Contacts</p>
          {data.contacts.map((c, i) => <CRMContactCard key={c?.contact_id ?? i} contact={c} />)}
        </div>
      )}

      {Array.isArray(data?.deals) && data.deals.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Deals</p>
          {data.deals.map((d, i) => <CRMDealCard key={d?.deal_id ?? i} deal={d} />)}
        </div>
      )}

      {data?.confirmation && (
        <div className="flex items-center gap-1 mt-2 pt-2 border-t border-border/50">
          <MdCheckCircle className="w-3.5 h-3.5 text-green-600" />
          <span className="text-xs text-muted-foreground">{data.confirmation}</span>
        </div>
      )}
    </div>
  )
}

function ChatBubble({ msg, activeTab }: { msg: ChatMessage; activeTab: TabKey }) {
  const isUser = msg.role === 'user'
  const tabConfig = TAB_CONFIG[activeTab]

  if (isUser) {
    return (
      <div className="flex justify-end mb-3">
        <div className="max-w-[75%]">
          <div className="bg-primary text-primary-foreground px-4 py-2.5 rounded-2xl rounded-br-md shadow-sm">
            <p className="text-sm">{msg.text}</p>
          </div>
          <p className="text-xs text-muted-foreground text-right mt-1 mr-1">{msg.timestamp}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start mb-3">
      <div className="max-w-[85%]">
        <div className="flex items-center gap-1.5 mb-1">
          <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center text-foreground/70">
            {tabConfig.icon}
          </div>
          <span className="text-xs font-medium text-muted-foreground">{tabConfig.label} Agent</span>
        </div>
        <div className="bg-card border border-border/50 px-4 py-3 rounded-2xl rounded-bl-md shadow-sm">
          {msg.error ? (
            <div className="flex items-start gap-2">
              <MdError className="w-4 h-4 text-destructive mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm text-destructive font-medium">Something went wrong</p>
                <p className="text-xs text-muted-foreground mt-1">{msg.error}</p>
                <p className="text-xs text-muted-foreground mt-1">Please try again.</p>
              </div>
            </div>
          ) : msg.data ? (
            <AgentResponseContent data={msg.data} />
          ) : msg.text ? (
            renderMarkdown(msg.text)
          ) : (
            <p className="text-sm text-muted-foreground">No response received.</p>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-1 ml-1">{msg.timestamp}</p>
      </div>
    </div>
  )
}

function WelcomeState({ tab }: { tab: TabKey }) {
  const config = TAB_CONFIG[tab]
  return (
    <div className="flex-1 flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mx-auto mb-4 text-foreground/60">
          <span className="text-3xl">{config.icon}</span>
        </div>
        <h2 className="text-lg font-semibold text-foreground mb-2">{config.label} Assistant</h2>
        <p className="text-sm text-muted-foreground">{config.welcome}</p>
      </div>
    </div>
  )
}

// --- ErrorBoundary ---

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// --- Main Page ---

export default function Page() {
  const [activeTab, setActiveTab] = useState<TabKey>('email')
  const [chatHistories, setChatHistories] = useState<Record<TabKey, ChatMessage[]>>({
    email: [],
    calendar: [],
    slack: [],
    crm: [],
  })
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [sampleMode, setSampleMode] = useState(false)
  const [sidebarExpanded, setSidebarExpanded] = useState(true)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showAgentInfo, setShowAgentInfo] = useState(false)

  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const sessionIds = useRef<Record<TabKey, string>>({
    email: generateId(),
    calendar: generateId(),
    slack: generateId(),
    crm: generateId(),
  })

  const currentMessages = sampleMode ? SAMPLE_DATA[activeTab] : chatHistories[activeTab]

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [currentMessages, loading, scrollToBottom])

  useEffect(() => {
    inputRef.current?.focus()
  }, [activeTab])

  const getCurrentTimestamp = () => {
    const now = new Date()
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const handleSend = async (messageText?: string) => {
    const text = (messageText ?? inputValue).trim()
    if (!text || loading) return

    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      text,
      timestamp: getCurrentTimestamp(),
    }

    setChatHistories(prev => ({
      ...prev,
      [activeTab]: [...prev[activeTab], userMsg],
    }))
    setInputValue('')
    setLoading(true)

    const agentId = AGENT_IDS[activeTab]
    setActiveAgentId(agentId)

    try {
      const result = await callAIAgent(text, agentId, {
        session_id: sessionIds.current[activeTab],
      })

      const parsed = parseAgentResponse(result)
      const fallbackText = result?.response?.message ?? result?.response?.result?.text ?? ''

      const agentMsg: ChatMessage = {
        id: generateId(),
        role: 'agent',
        text: typeof fallbackText === 'string' ? fallbackText : '',
        data: parsed,
        error: result?.success ? undefined : (result?.error ?? 'An unknown error occurred'),
        timestamp: getCurrentTimestamp(),
      }

      setChatHistories(prev => ({
        ...prev,
        [activeTab]: [...prev[activeTab], agentMsg],
      }))
    } catch (err) {
      const errorMsg: ChatMessage = {
        id: generateId(),
        role: 'agent',
        text: '',
        error: err instanceof Error ? err.message : 'Network error. Please try again.',
        timestamp: getCurrentTimestamp(),
      }

      setChatHistories(prev => ({
        ...prev,
        [activeTab]: [...prev[activeTab], errorMsg],
      }))
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const tabs: TabKey[] = ['email', 'calendar', 'slack', 'crm']

  return (
    <ErrorBoundary>
      <TooltipProvider>
        <div className="min-h-screen h-screen bg-background text-foreground flex font-sans">
          {/* Sidebar */}
          <div className={`flex flex-col border-r border-border bg-[hsl(210,40%,97%)] transition-all duration-300 ${sidebarExpanded ? 'w-52' : 'w-16'}`}>
            {/* Sidebar Header */}
            <div className="p-3 border-b border-border">
              <button onClick={() => setSidebarExpanded(prev => !prev)} className="w-full flex items-center gap-2 hover:bg-accent rounded-lg px-2 py-2 transition-colors">
                <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm flex-shrink-0">
                  SW
                </div>
                {sidebarExpanded && (
                  <span className="text-sm font-semibold text-foreground truncate">Smart Workspace</span>
                )}
              </button>
            </div>

            {/* Sidebar Tabs */}
            <nav className="flex-1 py-2 px-2 space-y-1">
              {tabs.map((tab) => {
                const config = TAB_CONFIG[tab]
                const isActive = activeTab === tab
                return (
                  <Tooltip key={tab}>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => setActiveTab(tab)}
                        className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200 ${isActive ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}
                      >
                        <span className="flex-shrink-0">{config.icon}</span>
                        {sidebarExpanded && <span className="text-sm font-medium truncate">{config.label}</span>}
                      </button>
                    </TooltipTrigger>
                    {!sidebarExpanded && (
                      <TooltipContent side="right">
                        <p>{config.label}</p>
                      </TooltipContent>
                    )}
                  </Tooltip>
                )
              })}
            </nav>

            {/* Agent Info Toggle */}
            <div className="px-2 pb-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => setShowAgentInfo(prev => !prev)}
                    className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200 ${showAgentInfo ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}
                  >
                    <MdInfo className="w-5 h-5 flex-shrink-0" />
                    {sidebarExpanded && <span className="text-sm font-medium">Agents</span>}
                  </button>
                </TooltipTrigger>
                {!sidebarExpanded && (
                  <TooltipContent side="right">
                    <p>Agent Info</p>
                  </TooltipContent>
                )}
              </Tooltip>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Header */}
            <header className="h-14 border-b border-border bg-background/80 backdrop-blur-sm flex items-center justify-between px-4 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-foreground">
                  <span className="text-foreground/70">{TAB_CONFIG[activeTab].icon}</span>
                  <h1 className="text-base font-semibold">{TAB_CONFIG[activeTab].label}</h1>
                </div>
                {activeAgentId && (
                  <Badge variant="secondary" className="text-xs animate-pulse">
                    Processing...
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Sample Data</span>
                  <Switch checked={sampleMode} onCheckedChange={setSampleMode} />
                </div>
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold text-primary">
                  U
                </div>
              </div>
            </header>

            {/* Chat + Agent Info Area */}
            <div className="flex-1 flex min-h-0">
              {/* Chat Area */}
              <div className="flex-1 flex flex-col min-w-0">
                {/* Messages */}
                <div ref={scrollRef} className="flex-1 overflow-y-auto">
                  {(currentMessages?.length ?? 0) === 0 && !loading ? (
                    <WelcomeState tab={activeTab} />
                  ) : (
                    <div className="max-w-3xl mx-auto px-4 py-4">
                      {Array.isArray(currentMessages) && currentMessages.map((msg) => (
                        <ChatBubble key={msg.id} msg={msg} activeTab={activeTab} />
                      ))}
                      {loading && <TypingIndicator />}
                    </div>
                  )}
                </div>

                {/* Quick Actions + Input */}
                <div className="border-t border-border bg-background/80 backdrop-blur-sm px-4 py-3 flex-shrink-0">
                  <div className="max-w-3xl mx-auto">
                    {/* Quick Action Chips */}
                    <div className="flex flex-wrap gap-2 mb-3">
                      {TAB_CONFIG[activeTab].quickActions.map((action) => (
                        <button
                          key={action}
                          onClick={() => handleSend(action)}
                          disabled={loading}
                          className="text-xs px-3 py-1.5 bg-secondary hover:bg-accent text-secondary-foreground rounded-full transition-colors disabled:opacity-50 border border-border/50"
                        >
                          {action}
                        </button>
                      ))}
                    </div>

                    {/* Input Bar */}
                    <div className="flex items-center gap-2">
                      <input
                        ref={inputRef}
                        type="text"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={TAB_CONFIG[activeTab].placeholder}
                        disabled={loading}
                        className="flex-1 px-4 py-2.5 bg-secondary/50 border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent disabled:opacity-50 transition-all"
                      />
                      <button
                        onClick={() => handleSend()}
                        disabled={loading || !inputValue.trim()}
                        className="w-10 h-10 flex items-center justify-center bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                      >
                        {loading ? (
                          <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                            <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-75" />
                          </svg>
                        ) : (
                          <MdSend className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Agent Info Panel */}
              {showAgentInfo && (
                <div className="w-64 border-l border-border bg-[hsl(210,40%,97%)] p-4 flex-shrink-0 overflow-y-auto">
                  <h3 className="text-sm font-semibold text-foreground mb-3">Agent Status</h3>
                  <div className="space-y-3">
                    {AGENT_INFO.map((agent) => {
                      const isActive = activeAgentId === agent.id
                      const isCurrentTab = AGENT_IDS[activeTab] === agent.id
                      return (
                        <div key={agent.id} className={`p-3 rounded-xl border transition-all ${isActive ? 'bg-primary/5 border-primary/30' : 'bg-white/75 border-border/50'}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isActive ? 'bg-green-500 animate-pulse' : isCurrentTab ? 'bg-green-500' : 'bg-muted-foreground/30'}`} />
                            <span className="text-xs font-semibold text-foreground">{agent.name}</span>
                          </div>
                          <p className="text-xs text-muted-foreground ml-4">{agent.purpose}</p>
                          {isActive && (
                            <div className="ml-4 mt-1">
                              <Badge variant="secondary" className="text-xs">Active</Badge>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  <div className="mt-4 pt-3 border-t border-border/50">
                    <p className="text-xs text-muted-foreground">Agent IDs are pre-configured. Each tab connects to its dedicated agent for specialized workspace operations.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </TooltipProvider>
    </ErrorBoundary>
  )
}
