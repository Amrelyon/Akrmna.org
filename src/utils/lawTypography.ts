import { LawTextStyle } from '../types/akrmna';

export const DEFAULT_LAW_TEXT_STYLE: Required<LawTextStyle> = {
  fontWeight: 'normal',
  fontSize: 'base',
  lineHeight: 'relaxed',
  letterSpacing: 'normal',
  paragraphSpacing: 'normal',
  textAlign: 'left',
};

export function getLawTypographyClasses(style?: LawTextStyle): {
  textClass: string;
  containerClass: string;
} {
  const s = { ...DEFAULT_LAW_TEXT_STYLE, ...(style || {}) };

  const weightMap: Record<NonNullable<LawTextStyle['fontWeight']>, string> = {
    normal: 'font-normal',
    medium: 'font-medium',
    semibold: 'font-semibold',
    bold: 'font-bold',
  };

  const sizeMap: Record<NonNullable<LawTextStyle['fontSize']>, string> = {
    sm: 'text-sm',
    base: 'text-base',
    lg: 'text-lg',
    xl: 'text-xl',
  };

  const lineMap: Record<NonNullable<LawTextStyle['lineHeight']>, string> = {
    normal: 'leading-normal',
    relaxed: 'leading-relaxed',
    loose: 'leading-loose',
  };

  const letterMap: Record<NonNullable<LawTextStyle['letterSpacing']>, string> = {
    tight: 'tracking-tight',
    normal: 'tracking-normal',
    wide: 'tracking-wide',
  };

  const spacingMap: Record<NonNullable<LawTextStyle['paragraphSpacing']>, string> = {
    compact: 'space-y-2',
    normal: 'space-y-4',
    spacious: 'space-y-7',
  };

  const alignMap: Record<NonNullable<LawTextStyle['textAlign']>, string> = {
    left: 'text-left',
    center: 'text-center',
    justify: 'text-justify',
  };

  return {
    textClass: `${weightMap[s.fontWeight]} ${sizeMap[s.fontSize]} ${lineMap[s.lineHeight]} ${letterMap[s.letterSpacing]} ${alignMap[s.textAlign]}`,
    containerClass: spacingMap[s.paragraphSpacing],
  };
}
