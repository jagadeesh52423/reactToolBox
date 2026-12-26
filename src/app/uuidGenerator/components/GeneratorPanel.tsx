'use client';

import React from 'react';
import PanelHeader from '@/components/common/PanelHeader';
import { IdType, FormatOptions, getIdTypeLabel } from '../utils/idGenerators';

interface GeneratorPanelProps {
  idType: IdType;
  quantity: number;
  format: FormatOptions;
  onIdTypeChange: (type: IdType) => void;
  onQuantityChange: (quantity: number) => void;
  onFormatChange: (format: FormatOptions) => void;
  onGenerate: () => void;
}

const ID_TYPES: IdType[] = ['uuid-v4', 'nanoid', 'objectid'];
const BATCH_SIZES = [1, 10, 25, 100];

export default function GeneratorPanel({
  idType,
  quantity,
  format,
  onIdTypeChange,
  onQuantityChange,
  onFormatChange,
  onGenerate,
}: GeneratorPanelProps) {
  return (
    <div className="tool-panel min-w-0">
      <PanelHeader title="Generator Settings" />

      <form className="space-y-4 p-3 sm:p-4" onSubmit={(event) => {
        event.preventDefault();
        onGenerate();
      }}>
        <div>
          <label htmlFor="id-type" className="mb-1 block text-sm font-medium">ID type</label>
          <select
            id="id-type"
            value={idType}
            className="tool-field w-full"
            onChange={(event) => onIdTypeChange(event.target.value as IdType)}
          >
            {ID_TYPES.map((type) => <option key={type} value={type}>{getIdTypeLabel(type)}</option>)}
          </select>
        </div>

        <fieldset>
          <legend className="text-sm font-medium">Format</legend>
          <div className="flex flex-wrap gap-x-4">
            {idType === 'uuid-v4' && (
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={format.hyphens}
                  onChange={(event) => onFormatChange({ ...format, hyphens: event.target.checked })}
                />
                Include hyphens
              </label>
            )}
            <label className="flex min-h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={format.uppercase}
                onChange={(event) => onFormatChange({ ...format, uppercase: event.target.checked })}
              />
              Uppercase
            </label>
          </div>
        </fieldset>

        <div>
          <label htmlFor="quantity-input" className="mb-1 block text-sm font-medium">Quantity (1–100)</label>
          <div className="flex flex-wrap items-center gap-2">
            <input
              id="quantity-input"
              type="number"
              min={1}
              max={100}
              value={quantity}
              onChange={(event) => {
                const value = event.target.valueAsNumber;
                if (Number.isFinite(value)) onQuantityChange(Math.max(1, Math.min(100, Math.trunc(value))));
              }}
              className="tool-field w-20 font-mono"
            />
            <button type="submit" className="tool-primary">
              Generate {quantity > 1 ? `${quantity} IDs` : 'ID'}
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Batch presets">
            {BATCH_SIZES.map((size) => (
              <button
                key={size}
                type="button"
                className={quantity === size ? 'tool-primary' : 'tool-secondary'}
                aria-label={`Set quantity to ${size}`}
                aria-pressed={quantity === size}
                onClick={() => onQuantityChange(size)}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}
