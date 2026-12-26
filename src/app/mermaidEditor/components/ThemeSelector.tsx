'use client';
import { CheckIcon } from '@/components/shared/Icons';
import { getThemeById, getThemeCategories, type CustomTheme } from '../themes';
import Menu, { MENU_ITEM } from './Menu';

interface ThemeSelectorProps {
  selectedThemeId: string;
  /** Lists the gradient themes, or all the others. */
  gradient: boolean;
  onSelectTheme: (theme: CustomTheme) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  'built-in': 'Built-in themes',
  'professional': 'Professional',
  'gradient': 'Gradient themes',
  'dark': 'Dark themes',
};

function Preview({ theme }: { theme: CustomTheme }) {
  const gradient = theme.gradients?.[0];
  if (gradient) {
    const stops = gradient.stops.map(stop => `${stop.color} ${stop.offset}`).join(', ');
    return (
      <span aria-hidden="true" className="size-5 shrink-0 rounded-full border border-slate-300 dark:border-slate-600"
        style={{ background: gradient.type === 'linear' ? `linear-gradient(to bottom, ${stops})` : `radial-gradient(circle, ${stops})` }} />
    );
  }
  return (
    <span aria-hidden="true" className="flex shrink-0 gap-0.5">
      {theme.previewColors.slice(0, 3).map(color => (
        <span key={color} className="size-4 rounded border border-slate-300 dark:border-slate-600" style={{ backgroundColor: color }} />
      ))}
    </span>
  );
}

export default function ThemeSelector({ selectedThemeId, gradient, onSelectTheme }: ThemeSelectorProps) {
  const selected = getThemeById(selectedThemeId);
  return (
    <Menu
      label={`Theme: ${selected?.name ?? 'none'}`}
      button={<>{selected && <Preview theme={selected} />}<span className="truncate">{selected?.name ?? 'Theme'}</span></>}
    >
      {close => Object.entries(getThemeCategories()).filter(([category]) => (category === 'gradient') === gradient).map(([category, themes]) => (
        <div key={category} role="group" aria-label={CATEGORY_LABELS[category]} className="py-1">
          <div aria-hidden="true" className="px-4 py-1 text-xs font-semibold text-slate-600 dark:text-slate-400">{CATEGORY_LABELS[category]}</div>
          {/* Documentation is a mode of its own, chosen beside this menu. */}
          {themes.filter(theme => theme.id !== 'documentation').map(theme => {
            const current = theme.id === selectedThemeId;
            return (
              <button key={theme.id} type="button" aria-current={current} onClick={() => { close(); onSelectTheme(theme); }}
                className={`${MENU_ITEM} ${current ? 'bg-blue-50 dark:bg-blue-900/30' : ''}`}>
                <Preview theme={theme} />
                {theme.name}
                {current && <CheckIcon className="ml-auto text-blue-700 dark:text-blue-300" />}
              </button>
            );
          })}
        </div>
      ))}
    </Menu>
  );
}
