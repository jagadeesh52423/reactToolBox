import { useState, useCallback, useMemo } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { TextCompareService } from '../services/TextCompareService';
import type { DiffResult, DiffStatistics, DiffOptions } from '../models/DiffModels';

interface Comparison {
  result: DiffResult;
  statistics: DiffStatistics;
}

export const useTextCompare = (defaultLeftText = '', defaultRightText = '') => {
  const [leftText, saveLeftText] = useLocalStorage('reactToolBox_textCompare_left', defaultLeftText);
  const [rightText, saveRightText] = useLocalStorage('reactToolBox_textCompare_right', defaultRightText);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [options, setOptions] = useState<DiffOptions>({
    ignoreWhitespace: false,
    ignoreCase: false,
  });
  const compareService = useMemo(() => new TextCompareService(), []);

  const compare = useCallback((currentOptions: DiffOptions) => {
    const result = compareService.compareTexts(leftText, rightText, currentOptions);
    setComparison({ result, statistics: compareService.calculateStatistics(result) });
  }, [leftText, rightText, compareService]);

  const computeDiff = useCallback(() => compare(options), [compare, options]);

  const clearComparison = useCallback(() => setComparison(null), []);

  const setLeftText = useCallback((text: string) => {
    if (text === leftText) return;
    saveLeftText(text);
    clearComparison();
  }, [leftText, saveLeftText, clearComparison]);

  const setRightText = useCallback((text: string) => {
    if (text === rightText) return;
    saveRightText(text);
    clearComparison();
  }, [rightText, saveRightText, clearComparison]);

  const resetTexts = useCallback(() => {
    saveLeftText('');
    saveRightText('');
    clearComparison();
  }, [saveLeftText, saveRightText, clearComparison]);

  const updateOptions = useCallback((newOptions: Partial<DiffOptions>) => {
    const nextOptions = { ...options, ...newOptions };
    setOptions(nextOptions);
    if (comparison) compare(nextOptions);
  }, [comparison, compare, options]);

  const swapTexts = useCallback(() => {
    saveLeftText(rightText);
    saveRightText(leftText);
    clearComparison();
  }, [saveLeftText, rightText, saveRightText, leftText, clearComparison]);

  return {
    leftText,
    rightText,
    diffResult: comparison?.result ?? null,
    statistics: comparison?.statistics ?? null,
    showDiff: comparison !== null,
    options,
    setLeftText,
    setRightText,
    computeDiff,
    clearComparison,
    resetTexts,
    updateOptions,
    swapTexts,
    compareService,
  };
};
