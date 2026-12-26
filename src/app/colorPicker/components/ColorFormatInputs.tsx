/**
 * Color Format Inputs Component
 *
 * Displays inputs for different color formats (HEX, RGB, HSL, HSV)
 * Follows Single Responsibility Principle
 */

import React, { useState } from 'react';
import { ColorFormat, RGB, HSL, HSV } from '../models/ColorModels';

interface ColorFormatInputsProps {
  activeTab: ColorFormat;
  onTabChange: (tab: ColorFormat) => void;
  hex: string;
  isValidHex: (hex: string) => boolean;
  rgb: RGB;
  hsl: HSL;
  hsv: HSV;
  onHexChange: (hex: string) => void;
  onRgbChange: (color: 'r' | 'g' | 'b', value: number) => void;
  onHslChange: (param: 'h' | 's' | 'l', value: number) => void;
  onHsvChange: (param: 'h' | 's' | 'v', value: number) => void;
}

export const ColorFormatInputs: React.FC<ColorFormatInputsProps> = ({
  activeTab,
  onTabChange,
  hex,
  isValidHex,
  rgb,
  hsl,
  hsv,
  onHexChange,
  onRgbChange,
  onHslChange,
  onHsvChange,
}) => {
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const [hexError, setHexError] = useState(false);
  const [sourceHex, setSourceHex] = useState(hex);

  if (hex !== sourceHex) {
    setSourceHex(hex);
    setHexDraft(null);
    setHexError(false);
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Color input format">
        {Object.values(ColorFormat).map((format) => (
          <button
            key={format}
            type="button"
            aria-pressed={format === activeTab}
            className={format === activeTab ? 'tool-primary' : 'tool-secondary'}
            onClick={() => onTabChange(format)}
          >
            {format.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="pt-3">
        {activeTab === ColorFormat.HEX && (
          <div>
            <label htmlFor="color-hex-input" className="mb-1 block text-sm font-medium">Hexadecimal</label>
            <input
              id="color-hex-input"
              type="text"
              className="tool-field w-full font-mono"
              value={hexDraft ?? hex}
              onChange={(event) => {
                const draft = event.target.value;
                setHexDraft(draft);
                setHexError(false);
                if (/^#?[0-9a-f]{6}$/i.test(draft)) onHexChange(draft);
              }}
              onBlur={() => {
                if (hexDraft === null) return;
                const draft = hexDraft.trim();
                if (isValidHex(draft)) {
                  onHexChange(draft);
                  setHexDraft(null);
                } else {
                  setHexError(true);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
                if (event.key === 'Escape') {
                  setHexDraft(null);
                  setHexError(false);
                }
              }}
              aria-invalid={hexError}
              aria-describedby={hexError ? 'color-hex-error' : undefined}
              placeholder="#000000"
              spellCheck={false}
            />
            {hexError && <p id="color-hex-error" className="mt-1 text-sm text-red-700 dark:text-red-300">Enter 3 or 6 hexadecimal digits.</p>}
          </div>
        )}

        {activeTab === ColorFormat.RGB && (
          <div className="flex gap-4">
            <div className="min-w-0 flex-1">
              <label htmlFor="rgb-r" className="block mb-2 text-sm font-medium">R</label>
              <input
                id="rgb-r"
                type="number"
                min="0"
                max="255"
                className="tool-field w-full"
                value={rgb.r}
                onChange={(e) => onRgbChange('r', parseInt(e.target.value))}
              />
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="rgb-g" className="block mb-2 text-sm font-medium">G</label>
              <input
                id="rgb-g"
                type="number"
                min="0"
                max="255"
                className="tool-field w-full"
                value={rgb.g}
                onChange={(e) => onRgbChange('g', parseInt(e.target.value))}
              />
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="rgb-b" className="block mb-2 text-sm font-medium">B</label>
              <input
                id="rgb-b"
                type="number"
                min="0"
                max="255"
                className="tool-field w-full"
                value={rgb.b}
                onChange={(e) => onRgbChange('b', parseInt(e.target.value))}
              />
            </div>
          </div>
        )}

        {activeTab === ColorFormat.HSL && (
          <div className="flex gap-4">
            <div className="min-w-0 flex-1">
              <label htmlFor="hsl-h" className="block mb-2 text-sm font-medium">H</label>
              <input
                id="hsl-h"
                type="number"
                min="0"
                max="360"
                className="tool-field w-full"
                value={hsl.h}
                onChange={(e) => onHslChange('h', parseInt(e.target.value))}
              />
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="hsl-s" className="block mb-2 text-sm font-medium">S%</label>
              <input
                id="hsl-s"
                type="number"
                min="0"
                max="100"
                className="tool-field w-full"
                value={hsl.s}
                onChange={(e) => onHslChange('s', parseInt(e.target.value))}
              />
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="hsl-l" className="block mb-2 text-sm font-medium">L%</label>
              <input
                id="hsl-l"
                type="number"
                min="0"
                max="100"
                className="tool-field w-full"
                value={hsl.l}
                onChange={(e) => onHslChange('l', parseInt(e.target.value))}
              />
            </div>
          </div>
        )}

        {activeTab === ColorFormat.HSV && (
          <div className="flex gap-4">
            <div className="min-w-0 flex-1">
              <label htmlFor="hsv-h" className="block mb-2 text-sm font-medium">H</label>
              <input
                id="hsv-h"
                type="number"
                min="0"
                max="360"
                className="tool-field w-full"
                value={hsv.h}
                onChange={(e) => onHsvChange('h', parseInt(e.target.value))}
              />
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="hsv-s" className="block mb-2 text-sm font-medium">S%</label>
              <input
                id="hsv-s"
                type="number"
                min="0"
                max="100"
                className="tool-field w-full"
                value={hsv.s}
                onChange={(e) => onHsvChange('s', parseInt(e.target.value))}
              />
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="hsv-v" className="block mb-2 text-sm font-medium">V%</label>
              <input
                id="hsv-v"
                type="number"
                min="0"
                max="100"
                className="tool-field w-full"
                value={hsv.v}
                onChange={(e) => onHsvChange('v', parseInt(e.target.value))}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
