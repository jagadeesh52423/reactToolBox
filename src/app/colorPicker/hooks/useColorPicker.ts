/**
 * useColorPicker Hook
 *
 * Custom React hook for managing color picker state and business logic
 * Follows Separation of Concerns and Single Responsibility principles
 */

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { ColorService } from '../services/ColorService';
import {
  ColorState,
  ColorFormat,
  PickerTab,
  HarmonyType,
  PaletteName,
  RGB,
  HSL,
  HSV,
  Notification,
} from '../models/ColorModels';

export const useColorPicker = (initialColor: string = '#3498db') => {
  const [colorService] = useState(() => new ColorService());
  const [persistedHex, setPersistedHex] = useLocalStorage<string>('reactToolBox_colorPicker_color', initialColor);
  const [editedColor, setEditedColor] = useState<ColorState | null>(null);
  const colorState = useMemo(() => {
    if (editedColor?.hex === persistedHex) return editedColor;
    const hex = typeof persistedHex === 'string' && colorService.isValidHex(persistedHex)
      ? colorService.formatHex(persistedHex)
      : initialColor;
    return colorService.getColorState(hex);
  }, [editedColor, persistedHex, initialColor, colorService]);
  const [colorHistory, setColorHistory] = useState<string[]>([]);
  const [activeFormatTab, setActiveFormatTab] = useState<ColorFormat>(ColorFormat.HEX);
  const [activePickerTab, setActivePickerTab] = useState<PickerTab>(PickerTab.INPUTS);
  const [selectedPalette, setSelectedPalette] = useState<PaletteName>('material');
  const [notification, setNotification] = useState<Notification | null>(null);

  const setColor = useCallback((hex: string, channels?: Partial<Omit<ColorState, 'hex'>>) => {
    setEditedColor({ ...colorService.getColorState(hex), ...channels });
    setPersistedHex(hex);
  }, [colorService, setPersistedHex]);

  const updateHex = useCallback((hex: string) => {
    if (colorService.isValidHex(hex)) setColor(colorService.formatHex(hex));
  }, [colorService, setColor]);

  const setRgb = useCallback((rgb: RGB) => {
    setColor(colorService.updateFromRgb(rgb), { rgb });
  }, [colorService, setColor]);

  const setHsl = useCallback((hsl: HSL) => {
    setColor(colorService.updateFromHsl(hsl), { hsl });
  }, [colorService, setColor]);

  const setHsv = useCallback((hsv: HSV) => {
    setColor(colorService.updateFromHsv(hsv), { hsv });
  }, [colorService, setColor]);

  const updateRgb = useCallback((color: keyof RGB, value: number) => {
    if (value >= 0 && value <= 255) setRgb({ ...colorState.rgb, [color]: value });
  }, [colorState.rgb, setRgb]);

  const updateHsl = useCallback((param: keyof HSL, value: number) => {
    if (value >= 0 && value <= (param === 'h' ? 360 : 100)) {
      setHsl({ ...colorState.hsl, [param]: value });
    }
  }, [colorState.hsl, setHsl]);

  const updateHsv = useCallback((param: keyof HSV, value: number) => {
    if (value >= 0 && value <= (param === 'h' ? 360 : 100)) {
      setHsv({ ...colorState.hsv, [param]: value });
    }
  }, [colorState.hsv, setHsv]);

  /**
   * Generate random color
   */
  const generateRandom = useCallback(() => {
    const randomHex = colorService.generateRandomColor();
    updateHex(randomHex);
  }, [colorService, updateHex]);

  /**
   * Show notification
   */
  const showNotification = useCallback(
    (message: string, type: 'success' | 'error' | 'info') => {
      setNotification({ message, type });
    },
    []
  );

  useEffect(() => {
    if (!notification) return;
    const timer = setTimeout(() => setNotification(null), 3000);
    return () => clearTimeout(timer);
  }, [notification]);

  /**
   * Use eyedropper API
   */
  const useEyedropper = useCallback(async () => {
    if (typeof window !== 'undefined' && 'EyeDropper' in window) {
      try {
        // @ts-expect-error - EyeDropper is experimental
        const eyeDropper = new EyeDropper();
        const result = await eyeDropper.open();
        updateHex(result.sRGBHex);
      } catch {
        showNotification('Eyedropper cancelled', 'info');
      }
    } else {
      showNotification('Eyedropper API is not supported in this browser', 'error');
    }
  }, [showNotification, updateHex]);

  /**
   * Save color to history
   */
  const saveToHistory = useCallback(() => {
    if (!colorHistory.includes(colorState.hex)) {
      setColorHistory((prev) => [colorState.hex, ...prev].slice(0, 20));
      showNotification('Color saved for this session', 'success');
    } else {
      showNotification('Color already in history', 'info');
    }
  }, [colorHistory, colorState.hex, showNotification]);

  /**
   * Clear color history
   */
  const clearHistory = useCallback(() => {
    setColorHistory([]);
    showNotification('History cleared', 'success');
  }, [showNotification]);

  /**
   * Copy color to clipboard
   */
  const copyToClipboard = useCallback(
    async (format: ColorFormat) => {
      const textToCopy = colorService.getFormattedColor(format, colorState);

      try {
        await navigator.clipboard.writeText(textToCopy);
        showNotification(`Copied ${format.toUpperCase()} color to clipboard`, 'success');
      } catch {
        showNotification('Copy failed. Select the color value and copy it manually.', 'error');
      }
    },
    [colorService, colorState, showNotification]
  );

  /**
   * Get color harmony
   */
  const getColorHarmony = useCallback(
    (type: HarmonyType) => {
      return colorService.generateColorHarmony(colorState.hex, type);
    },
    [colorService, colorState.hex]
  );

  return {
    // Color state
    colorState,
    hex: colorState.hex,
    rgb: colorState.rgb,
    hsl: colorState.hsl,
    hsv: colorState.hsv,

    // Update functions
    updateHex,
    updateRgb,
    updateHsl,
    updateHsv,
    setRgb,
    setHsl,
    setHsv,

    // Actions
    generateRandom,
    useEyedropper,
    saveToHistory,
    clearHistory,
    copyToClipboard,
    getColorHarmony,

    // History
    colorHistory,

    // Tabs
    activeFormatTab,
    setActiveFormatTab,
    activePickerTab,
    setActivePickerTab,

    // Palettes
    selectedPalette,
    setSelectedPalette,

    // Notification
    notification,
    showNotification,

    // Service
    colorService,
  };
};
