export interface DayPalette {
  headerGradient: string;
  softBg: string;
  border: string;
  line: string;
  accentText: string;
  badgeBg: string;
  nodeBg: string;
}

const DAY_PALETTES: DayPalette[] = [
  {
    headerGradient: 'from-[#006948] to-[#004A33]',
    softBg: 'bg-[#00251C]',
    border: 'border-[#185142]',
    line: 'bg-[#185142]',
    accentText: 'text-[#00E29F]',
    badgeBg: 'bg-[#00FEB4] text-[#003825]',
    nodeBg: 'bg-[#00FEB4] text-[#003825]',
  },
  {
    headerGradient: 'from-[#006780] to-[#004658]',
    softBg: 'bg-[#00251C]',
    border: 'border-[#185142]',
    line: 'bg-[#16596e]',
    accentText: 'text-[#6CD3F7]',
    badgeBg: 'bg-[#6CD3F7]/20 text-[#6CD3F7]',
    nodeBg: 'bg-[#6CD3F7] text-[#002430]',
  },
  {
    headerGradient: 'from-[#B90035] to-[#870026]',
    softBg: 'bg-[#00251C]',
    border: 'border-[#5a1c2e]',
    line: 'bg-[#7d1d38]',
    accentText: 'text-[#FF8890]',
    badgeBg: 'bg-[#FF8890]/20 text-[#FFD0D4]',
    nodeBg: 'bg-[#FF8890] text-[#3d0011]',
  },
  {
    headerGradient: 'from-[#0f5c52] to-[#003e4d]',
    softBg: 'bg-[#00251C]',
    border: 'border-[#185142]',
    line: 'bg-[#185142]',
    accentText: 'text-[#00E29F]',
    badgeBg: 'bg-[#00E29F]/20 text-[#C8FFE1]',
    nodeBg: 'bg-[#00E29F] text-[#003825]',
  },
  {
    headerGradient: 'from-[#1a5276] to-[#0c354f]',
    softBg: 'bg-[#00251C]',
    border: 'border-[#1f4d63]',
    line: 'bg-[#1f4d63]',
    accentText: 'text-[#6CD3F7]',
    badgeBg: 'bg-[#6CD3F7]/20 text-[#E2F6FF]',
    nodeBg: 'bg-[#6CD3F7] text-[#002430]',
  },
  {
    headerGradient: 'from-[#8c1d40] to-[#5e122c]',
    softBg: 'bg-[#00251C]',
    border: 'border-[#5a1c2e]',
    line: 'bg-[#6d2239]',
    accentText: 'text-[#FF8890]',
    badgeBg: 'bg-[#FF8890]/20 text-[#FFEFEF]',
    nodeBg: 'bg-[#FF8890] text-[#3d0011]',
  },
];

export function getDayPalette(dayNumber: number): DayPalette {
  const index = Math.max(0, dayNumber - 1) % DAY_PALETTES.length;
  return DAY_PALETTES[index];
}

export type StopCategoryKey = 'drive' | 'charging' | 'food' | 'stay' | 'landmark';

export interface StopStyle {
  key: StopCategoryKey;
  iconBg: string;
  labelText: string;
  costText: string;
}

export function getStopStyle(category: string): StopStyle {
  const value = category.toLowerCase();
  if (value.includes('charg') || value.includes('fuel') || value.includes('ev') || value.includes('gas')) {
    return {
      key: 'charging',
      iconBg: 'bg-[#00FEB4] text-[#003825]',
      labelText: 'text-[#00E29F]',
      costText: 'text-[#00FEB4]',
    };
  }
  if (
    value.includes('food') ||
    value.includes('meal') ||
    value.includes('cafe') ||
    value.includes('lunch') ||
    value.includes('dinner') ||
    value.includes('breakfast')
  ) {
    return {
      key: 'food',
      iconBg: 'bg-[#B90035] text-[#FFEFEF]',
      labelText: 'text-[#FF8890]',
      costText: 'text-[#FF8890]',
    };
  }
  if (
    value.includes('stay') ||
    value.includes('hotel') ||
    value.includes('check-in') ||
    value.includes('camp') ||
    value.includes('resort')
  ) {
    return {
      key: 'stay',
      iconBg: 'bg-[#006780] text-[#E2F6FF]',
      labelText: 'text-[#6CD3F7]',
      costText: 'text-[#6CD3F7]',
    };
  }
  if (
    value.includes('drive') ||
    value.includes('transit') ||
    value.includes('route') ||
    value.includes('depart') ||
    value.includes('flight')
  ) {
    return {
      key: 'drive',
      iconBg: 'bg-[#006948] text-[#C8FFE1]',
      labelText: 'text-[#00E29F]',
      costText: 'text-[#C8FFE1]',
    };
  }
  return {
    key: 'landmark',
    iconBg: 'bg-[#6CD3F7] text-[#002430]',
    labelText: 'text-[#6CD3F7]',
    costText: 'text-[#E2F6FF]',
  };
}

export function getChecklistCategoryTextColor(category: string): string {
  const value = category.toLowerCase();
  if (value.includes('doc')) return 'text-[#6CD3F7]';
  if (value.includes('veh')) return 'text-[#00E29F]';
  return 'text-[#FF8890]';
}
