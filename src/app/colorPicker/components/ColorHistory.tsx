import React from 'react';

interface ColorHistoryProps {
  colors: string[];
  onColorSelect: (color: string) => void;
  onClearHistory: () => void;
}

const ColorHistory: React.FC<ColorHistoryProps> = ({ colors, onColorSelect, onClearHistory }) => {
  return (
    <div className="tool-panel p-3 sm:p-4">
      <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
        <h3 className="text-lg font-medium dark:text-gray-200">Color History</h3>
        {colors.length > 0 && (
          <button type="button" onClick={onClearHistory} className="tool-secondary">Clear All</button>
        )}
      </div>
      <p id="color-history-note" className="text-sm text-slate-600 dark:text-slate-300">
        Saved colors clear when you leave or reload this tool.
      </p>
      <div className="mt-4 grid grid-cols-4 gap-2 empty:hidden">
        {colors.map((color) => (
          <button
            type="button"
            key={color}
            className="w-full min-h-9 aspect-square rounded border border-slate-300 dark:border-slate-600"
            style={{ backgroundColor: color }}
            onClick={() => onColorSelect(color)}
            title={color}
            aria-label={`Select color ${color}`}
          />
        ))}
      </div>
    </div>
  );
};

export default ColorHistory;
