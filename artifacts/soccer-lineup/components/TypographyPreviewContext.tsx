import React, { createContext, useContext } from 'react';

export type TypographyPreviewSize = 'small' | 'standard' | 'large';

export type TypographyPreviewStyle = {
  sizes: Record<TypographyPreviewSize, number>;
  weight: number;
  family: 'System' | 'Inter';
};

export type TypographyPreviewContextValue = {
  size: TypographyPreviewSize;
  stylesBySignature: Record<string, TypographyPreviewStyle>;
  stylesByTypeId: Record<string, TypographyPreviewStyle>;
  typeIdsByTextAndSignature: Record<string, string>;
  fieldsByTextAndSignature: Record<string, string>;
  uniqueFieldBySignature: Record<string, string>;
  onSelectElement: (field: string) => void;
  screen?: string;
};

const TypographyPreviewContext = createContext<TypographyPreviewContextValue | null>(null);

export const TypographyPreviewProvider = TypographyPreviewContext.Provider;

export function useTypographyPreview() {
  return useContext(TypographyPreviewContext);
}

export function getTypographySignature(
  fontSize: number | undefined,
  fontWeight: string | number | undefined,
  fontFamily: string | undefined,
) {
  if (typeof fontSize !== 'number') return null;
  const normalizedWeight =
    fontWeight === 'bold' ? 700 :
    fontWeight === 'normal' || fontWeight == null ? 400 :
    Number(fontWeight) || 400;
  const normalizedFamily = fontFamily?.startsWith('Inter') ? 'Inter' : 'System';
  return `${Math.round(fontSize)}|${normalizedWeight}|${normalizedFamily}`;
}

function stringifyText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(stringifyText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(value)) {
    return stringifyText(value.props.children);
  }
  return '';
}

export function getTypographyTextKey(signature: string, text: unknown) {
  const normalizedText = stringifyText(text).replace(/\s+/g, ' ').trim().toLocaleLowerCase();
  return normalizedText ? `${signature}::${normalizedText}` : null;
}

export function applyTypographyPreviewStyle(
  style: import('react-native').TextStyle,
  originalStyle: import('react-native').TextStyle | undefined,
  preview: TypographyPreviewContextValue | null,
  text?: unknown,
) {
  if (!preview || typeof originalStyle?.fontSize !== 'number') return style;
  const signature = getTypographySignature(
    originalStyle.fontSize,
    originalStyle.fontWeight,
    originalStyle.fontFamily,
  );
  if (!signature) return style;

  const elementKey = getTypographyTextKey(signature, text);
  const scopedElementKey = elementKey && preview.screen ? `${preview.screen}::${elementKey}` : undefined;
  const sharedElementKey = elementKey ? `Shared UI::${elementKey}` : undefined;
  const elementTypeId = (scopedElementKey ? preview.typeIdsByTextAndSignature[scopedElementKey] : undefined) ??
    (sharedElementKey ? preview.typeIdsByTextAndSignature[sharedElementKey] : undefined) ??
    (elementKey ? preview.typeIdsByTextAndSignature[elementKey] : undefined);
  const override =
    (elementTypeId ? preview.stylesByTypeId[elementTypeId] : undefined) ??
    preview.stylesBySignature[signature];
  if (!override) return style;

  const targetSize = override.sizes[preview.size];
  const currentSize = style.fontSize;
  const ratio = typeof currentSize === 'number' && currentSize > 0
    ? targetSize / currentSize
    : 1;
  const result = { ...style, fontSize: targetSize, fontWeight: String(override.weight) as import('react-native').TextStyle['fontWeight'] };
  if (typeof result.lineHeight === 'number') result.lineHeight = Math.round(result.lineHeight * ratio);
  if (typeof result.letterSpacing === 'number') result.letterSpacing *= ratio;

  if (override.family === 'Inter') {
    const interFamilies: Record<number, string> = {
      400: 'Inter_400Regular',
      500: 'Inter_500Medium',
      600: 'Inter_600SemiBold',
      700: 'Inter_700Bold',
    };
    result.fontFamily = interFamilies[override.weight] ?? 'Inter_400Regular';
  } else {
    delete result.fontFamily;
  }
  return result;
}
