import type { Move } from '@prove/witness';
import { MOVES } from './words.ts';

/** While people move the phone, they do not look at its screen. So it also shakes and speaks. */
export function tell(move: Move) {
  navigator.vibrate?.(60);
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const words = new SpeechSynthesisUtterance(MOVES[move].say.replace(' the phone', ''));
  words.lang = 'en';
  words.rate = 1.1;
  speechSynthesis.speak(words);
}

/** An iPhone only speaks later if it has spoken once right after a touch. */
export function warmUp() {
  if ('speechSynthesis' in window) speechSynthesis.speak(new SpeechSynthesisUtterance(' '));
}
