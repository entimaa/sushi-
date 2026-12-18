// صوت تنبيه متكرر للأدمن عند وصول طلبية جديدة (يتوقف عند قبولها أو رفضها)
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

let player = null;

export function startAlarm() {
  try {
    if (!player) {
      setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
      player = createAudioPlayer(require('../assets/new-order.wav'));
      player.loop = true;
    }
    if (!player.playing) {
      player.seekTo(0);
      player.play();
    }
  } catch (e) {
    console.log('alarm error:', e?.message);
  }
}

export function stopAlarm() {
  try {
    if (player?.playing) player.pause();
  } catch {}
}
