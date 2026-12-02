export interface CampaignTimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isLive: boolean;
}

export const CAMPAIGN_CONFIG = {
  status: 'coming_soon' as 'coming_soon' | 'live',
  badgeLabel: 'COMING SOON',
  title: 'Be Shahu, Build Ambedkar — Education Support Campaign',
  shortTitle: 'Education Support Campaign',
  // Launch Target: 3 December 2026, 12:00 AM IST
  launchDateIso: '2026-12-03T00:00:00+05:30',
  launchDateDisplay: '3 Dec 2026',
  goalAmount: 1000000, // ₹10,00,000
} as const;

export function getCampaignTimeLeft(): CampaignTimeLeft {
  const target = new Date(CAMPAIGN_CONFIG.launchDateIso).getTime();
  const now = Date.now();
  const diff = target - now;

  if (diff <= 0) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isLive: true,
    };
  }

  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
    isLive: false,
  };
}
