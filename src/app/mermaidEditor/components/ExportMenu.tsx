import type { ExportAction } from '../utils/diagramExport';
import Menu, { MENU_ITEM } from './Menu';

const ACTIONS: Array<[ExportAction, string]> = [
  ['copy-png', 'Copy PNG'],
  ['copy-svg', 'Copy SVG code'],
  ['download-png', 'Download PNG'],
  ['download-svg', 'Download SVG'],
];

export default function ExportMenu({ disabled, onExport }: { disabled: boolean; onExport: (action: ExportAction) => void }) {
  return (
    <Menu button="Export" buttonClass="tool-primary" disabled={disabled}>
      {close => ACTIONS.map(([action, name]) => (
        <button key={action} type="button" className={MENU_ITEM} onClick={() => { close(); onExport(action); }}>{name}</button>
      ))}
    </Menu>
  );
}
