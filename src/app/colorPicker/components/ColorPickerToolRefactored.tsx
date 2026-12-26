/**
 * Color Picker Tool (Refactored)
 *
 * Main component for the Color Picker tool
 * Refactored following SOLID principles and design patterns:
 *
 * - Single Responsibility: Component only orchestrates sub-components
 * - Open/Closed: Easy to extend with new converters or harmony types
 * - Dependency Inversion: Depends on abstractions (hook, services)
 * - Strategy Pattern: Different color converters and harmony generators
 * - Service Layer: Business logic separated from UI
 * - Separation of Concerns: Converters, Services, Hooks, Components are separate
 *
 * Architecture:
 * - Converters: StandardColorConverter (implements IColorConverter)
 * - Services: ColorService (facade), ColorHarmonyService
 * - Hook: useColorPicker manages state and business logic
 * - Components: Focused UI components with single responsibilities
 */

'use client';
import React, { useState, useEffect } from 'react';
import { useColorPicker } from '../hooks/useColorPicker';
import { ColorPreview } from './ColorPreview';
import { ColorFormatInputs } from './ColorFormatInputs';
import { ColorSliders } from './ColorSliders';
import { ColorPalettes } from './ColorPalettes';
import { ColorWheelPicker } from './ColorWheelPicker';
import { ColorHarmonyDisplay } from './ColorHarmonyDisplay';
import ColorHistory from './ColorHistory';
import ToastNotification from '@/components/common/ToastNotification';
import { PickerTab } from '../models/ColorModels';

const PICKER_TABS = [
  { tab: PickerTab.INPUTS, label: 'Inputs' },
  { tab: PickerTab.PALETTES, label: 'Palettes' },
  { tab: PickerTab.WHEEL, label: 'Wheel' },
  { tab: PickerTab.HARMONY, label: 'Harmony' },
];

const ColorPickerToolRefactored: React.FC = () => {
  const {
    hex,
    rgb,
    hsl,
    hsv,
    updateHex,
    updateRgb,
    updateHsl,
    updateHsv,
    setHsv,
    generateRandom,
    useEyedropper,
    saveToHistory,
    clearHistory,
    copyToClipboard,
    getColorHarmony,
    colorHistory,
    activeFormatTab,
    setActiveFormatTab,
    activePickerTab,
    setActivePickerTab,
    selectedPalette,
    setSelectedPalette,
    toast,
    clearToast,
    colorService,
  } = useColorPicker('#3498db');

  // Check for EyeDropper support after mount to avoid hydration mismatch
  const [isEyedropperSupported, setIsEyedropperSupported] = useState(false);
  useEffect(() => {
    setIsEyedropperSupported('EyeDropper' in window);
  }, []);

  return (
    <section className="tool-page min-h-[var(--tool-content-height)] p-3 sm:p-4">
      <ToastNotification toast={toast} onClose={clearToast} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4">
          <ColorPreview
            hex={hex}
            rgb={rgb}
            onSaveToHistory={saveToHistory}
            onRandomColor={generateRandom}
            onEyedropper={useEyedropper}
            onCopyColor={copyToClipboard}
            isEyedropperSupported={isEyedropperSupported}
          />

          <div className="tool-panel">
            <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3 dark:border-slate-700" role="group" aria-label="Color picking method">
              {PICKER_TABS.map(({ tab, label }) => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={activePickerTab === tab}
                  className={activePickerTab === tab ? 'tool-primary' : 'tool-secondary'}
                  onClick={() => setActivePickerTab(tab)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="p-3 sm:p-4">
              {activePickerTab === PickerTab.INPUTS && (
                <div className="space-y-6">
                  <ColorFormatInputs
                    activeTab={activeFormatTab}
                    onTabChange={setActiveFormatTab}
                    hex={hex}
                    isValidHex={colorService.isValidHex}
                    rgb={rgb}
                    hsl={hsl}
                    hsv={hsv}
                    onHexChange={updateHex}
                    onRgbChange={updateRgb}
                    onHslChange={updateHsl}
                    onHsvChange={updateHsv}
                  />

                  <ColorSliders rgb={rgb} onRgbChange={updateRgb} />
                </div>
              )}

              {activePickerTab === PickerTab.PALETTES && (
                <ColorPalettes
                  selectedPalette={selectedPalette}
                  onPaletteChange={setSelectedPalette}
                  onColorSelect={updateHex}
                  colorService={colorService}
                />
              )}

              {activePickerTab === PickerTab.WHEEL && (
                <ColorWheelPicker hsv={hsv} onHsvChange={setHsv} />
              )}

              {activePickerTab === PickerTab.HARMONY && (
                <ColorHarmonyDisplay
                  currentColor={hex}
                  onColorSelect={updateHex}
                  getColorHarmony={getColorHarmony}
                />
              )}
            </div>
          </div>
        </div>

        <ColorHistory
          colors={colorHistory}
          onColorSelect={updateHex}
          onClearHistory={clearHistory}
        />
      </div>
    </section>
  );
};

export default ColorPickerToolRefactored;
