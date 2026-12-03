export interface CampaignTimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isLive: boolean;
  isEnded: boolean;
}

export const CAMPAIGN_CONFIG = {
  status: 'live' as 'coming_soon' | 'live',
  badgeLabel: 'LIVE • 4–6 DEC',
  title: 'Be Shahu, Build Ambedkar — Education Support Campaign',
  shortTitle: 'Be Shahu, Build Ambedkar',
  tagline: '|| शिक्षणातून परिवर्तन, परिवर्तनातून समता ||',
  campaignStartIso: '2026-12-04T00:00:00+05:30',
  campaignEndIso: '2026-12-06T23:59:59+05:30',
  campaignDateRangeEn: '4 – 6 Dec 2026',
  campaignDateRangeMr: '४ ते ६ डिसेंबर २०२६',
  campaignEndDisplay: '6 Dec 2026',
  goalAmount: 500000, // ₹5,00,000 (₹5 Lakh)
} as const;

export function getCampaignTimeLeft(): CampaignTimeLeft {
  const endMs = new Date(CAMPAIGN_CONFIG.campaignEndIso).getTime();
  const diff = Math.max(0, endMs - Date.now());

  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isLive: true,
      isEnded: true,
    };
  }

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    isLive: true,
    isEnded: false,
  };
}
