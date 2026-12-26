'use client';

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import CronInputPanel from './CronInputPanel';
import CronResultsPanel from './CronResultsPanel';
import {
  parseCronExpression,
  getNextRuns,
  expressionToBuilder,
  builderToExpression,
  detectFieldCount,
  CronFieldCount,
} from '../utils/cronUtils';

export default function CronParserTool() {
    const searchParams = useSearchParams();
    const urlExpr = searchParams.get('expr');

    const [storedExpr, setStoredExpr] = useLocalStorage<string>('reactToolBox_cronParser_expr', '*/5 * * * *');

    const initialExpr = urlExpr || '*/5 * * * *';
    const [expression, setExpressionRaw] = useState(initialExpr);
    const [isClientReady, setIsClientReady] = useState(false);

    useEffect(() => setIsClientReady(true), []);
    // Restore from localStorage when no URL param is present (after hydration)
    useEffect(() => {
        if (!urlExpr && storedExpr && storedExpr !== '*/5 * * * *') {
            setExpressionRaw(storedExpr);
            const detectedCount = detectFieldCount(storedExpr);
            setFieldCount(detectedCount);
            const parsed = expressionToBuilder(storedExpr);
            if (parsed) {
                setBuilderValues(parsed);
            }
        }
    }, [storedExpr, urlExpr]);

    // Wrap setter to also persist to localStorage
    const setExpression = useCallback((value: string) => {
        setExpressionRaw(value);
        setStoredExpr(value);
    }, [setStoredExpr]);
    const [fieldCount, setFieldCount] = useState<CronFieldCount>(() => detectFieldCount(initialExpr));
    const [builderValues, setBuilderValues] = useState(() => {
        return expressionToBuilder(initialExpr) || {
            second: '0',
            minute: '*/5',
            hour: '*',
            dayOfMonth: '*',
            month: '*',
            dayOfWeek: '*',
            year: '*',
        };
    });

    const parseResult = useMemo(() => parseCronExpression(expression), [expression]);
    const nextRuns = useMemo(() => {
        if (!isClientReady) return null;
        if (!parseResult.isValid) return [];
        return getNextRuns(expression, 10);
    }, [expression, isClientReady, parseResult.isValid]);

    const handleExpressionChange = useCallback((value: string) => {
        setExpression(value);
        const detectedCount = detectFieldCount(value);
        setFieldCount(detectedCount);
        const parsed = expressionToBuilder(value);
        if (parsed) {
            setBuilderValues(parsed);
        }
    }, [setExpression]);

    const handleBuilderChange = useCallback((field: string, value: string) => {
        const updated = { ...builderValues, [field]: value };
        setBuilderValues(updated);
        setExpression(builderToExpression(updated, fieldCount));
    }, [builderValues, fieldCount, setExpression]);

    const handleFieldCountChange = useCallback((newCount: CronFieldCount) => {
        setFieldCount(newCount);
        const newExpr = builderToExpression(builderValues, newCount);
        setExpression(newExpr);
    }, [builderValues, setExpression]);

    return (
        <section className="tool-page grid min-h-[var(--tool-content-height)] items-start gap-4 p-3 sm:p-4 lg:grid-cols-2">
            <CronInputPanel
                expression={expression}
                builderValues={builderValues}
                fieldCount={fieldCount}
                onExpressionChange={handleExpressionChange}
                onBuilderChange={handleBuilderChange}
                onPresetSelect={handleExpressionChange}
                onFieldCountChange={handleFieldCountChange}
                error={parseResult.error}
                description={parseResult.description}
                note={parseResult.note}
                currentYear={isClientReady ? new Date().getFullYear() : null}
            />
            <CronResultsPanel
                description={parseResult.description}
                isValid={parseResult.isValid}
                nextRuns={nextRuns}
                expression={expression}
                fieldCount={parseResult.fieldCount}
            />
        </section>
    );
}
