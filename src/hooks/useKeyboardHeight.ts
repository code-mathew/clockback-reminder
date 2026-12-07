import { useEffect, useState } from 'react';
import { Dimensions, Keyboard } from 'react-native';

/**
 * Height of the on-screen keyboard (0 when hidden). With edge-to-edge layouts
 * the window no longer shrinks for the keyboard, so bottom bars lift
 * themselves by this amount.
 */
export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      // Measure from the keyboard's top edge to the bottom of the screen:
      // endCoordinates.height leaves out the navigation-bar area under the
      // keyboard, which edge-to-edge screens draw behind.
      const fromTop = Dimensions.get('screen').height - e.endCoordinates.screenY;
      setHeight(Math.max(e.endCoordinates.height, fromTop));
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
