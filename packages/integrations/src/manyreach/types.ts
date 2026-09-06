export interface MrEnvelope<T> {
  code: number
  message: string
  data: T
}

export interface MrCampaign {
  campaignID: number
  campaignGuid: string
  organizationID: number
  dateCreated: string
  name: string
  desc: string | null
  active: boolean
  campStatus: 'running' | 'paused' | 'completed' | 'archived' | 'draft' | string
  from: string | null
  fromName: string | null
  subject: string | null
  body: string | null
  prospects: number
  prospectsActive?: number
  sents: number
  opens: number
  clicks: number
  bounces: number
  replies: number
  opensInitial?: number
  clicksInitial?: number
  repliesInitial?: number
  bouncesInitial?: number
  conversions?: number
  interestedCount?: number
  dailyLimit?: number
  dailyLimitPer?: string
  scheduleTimeZone?: string
}

export interface MrCampaignProspect {
  emailID: number
  emailGuid: string
  campaignID: number
  email: string
  name: string | null
  sender: string | null
  subject: string | null
  renderStatus: string
  dateAdded: string
  dateSentInitial: string | null
  sents: number
  opens: number
  clicks: number
  replies: number
  sent: boolean
  opened: boolean
  clicked: boolean
  replied: boolean
  bounced: boolean
  bouncedSoft: boolean | null
  bounceDescription: string | null
  sendingStatus: number
  sendingActive: boolean
  autoReply: string | null
  converted: boolean
  listSubID?: number
}

export interface MrList {
  listID: number
  title: string
  folderName?: string
  dateCreated: string
  organizationID: number
}

export interface MrSender {
  senderID: number
  organizationID: number
  email: string
  getFullName?: string
  dailyLimit: number
  hasErrors: boolean
  isMS?: boolean
  defaultSendingService?: string
  getActiveCampaigns?: number[] | unknown[]
  dateCreated: string
  getDelayMin?: number
}

/** Prospect payload for add endpoints. `email` is required; other keys become merge fields. */
export interface MrProspectInput {
  email: string
  firstName?: string
  lastName?: string
  name?: string
  company?: string
  title?: string
  website?: string
  linkedin?: string
  phone?: string
  city?: string
  country?: string
  timeZone?: string
  /** any custom merge fields e.g. { ICEBREAKER: '...', Remarks: '...' } */
  [key: string]: string | number | boolean | undefined
}

export interface MrMessage {
  id?: number | string
  emailID?: number
  campaignID?: number
  direction?: 'sent' | 'received' | string
  type?: string
  from?: string
  to?: string
  subject?: string | null
  body?: string | null
  bodyText?: string | null
  date?: string
  dateSent?: string
  dateReceived?: string
  [key: string]: unknown
}

/** Webhook payloads are configured in the Manyreach UI; shape is provider-defined so we normalise loosely. */
export interface MrWebhookEvent {
  event?: string
  eventType?: string
  type?: string
  campaignID?: number | string
  campaignId?: number | string
  campaign_id?: number | string
  campaignName?: string
  email?: string
  prospectEmail?: string
  to?: string
  from?: string
  sender?: string
  subject?: string
  body?: string
  message?: string
  text?: string
  replyBody?: string
  messageId?: string | number
  emailID?: number
  date?: string
  timestamp?: string
  [key: string]: unknown
}
